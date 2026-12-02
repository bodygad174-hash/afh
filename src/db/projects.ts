import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { projects, users } from './schema.ts';
import { isAdminEmail } from '../utils/modelRegistry.ts';
import { assertResourceOwnership, HttpForbiddenError } from '../server/security.ts';
import type { ProjectState } from '../types/studio.ts';

export interface SavedProjectSummary {
  id: number;
  title: string;
  aspectRatio: string;
  videoStyle: string;
  sceneCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface SavedProjectRecord extends SavedProjectSummary {
  projectData: ProjectState;
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string | null,
  photoUrl?: string | null
) {
  try {
    const admin = isAdminEmail(email);
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName ?? null,
        photoUrl: photoUrl ?? null,
        role: admin ? 'admin' : 'user',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName: displayName ?? null,
          photoUrl: photoUrl ?? null,
          ...(admin ? { role: 'admin' } : {}),
          updatedAt: new Date(),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Failed to upsert user:', error);
    throw new Error('تعذر تحديث بيانات الحساب. حاول مرة أخرى لاحقاً.', {
      cause: error,
    });
  }
}

export async function listUserProjects(uid: string): Promise<SavedProjectSummary[]> {
  try {
    const rows = await db
      .select({
        id: projects.id,
        title: projects.title,
        aspectRatio: projects.aspectRatio,
        videoStyle: projects.videoStyle,
        sceneCount: projects.sceneCount,
        createdAt: projects.createdAt,
        updatedAt: projects.updatedAt,
      })
      .from(projects)
      .innerJoin(users, eq(projects.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(projects.updatedAt));

    return rows;
  } catch (error) {
    console.error('Failed to list user projects:', error);
    throw new Error('تعذر تحميل قائمة المشاريع المحفوظة.', { cause: error });
  }
}

export async function getUserProjectById(
  uid: string,
  projectId: number
): Promise<SavedProjectRecord | null> {
  try {
    const rows = await db
      .select({
        id: projects.id,
        title: projects.title,
        aspectRatio: projects.aspectRatio,
        videoStyle: projects.videoStyle,
        sceneCount: projects.sceneCount,
        projectData: projects.projectData,
        createdAt: projects.createdAt,
        updatedAt: projects.updatedAt,
      })
      .from(projects)
      .innerJoin(users, eq(projects.userId, users.id))
      .where(and(eq(projects.id, projectId), eq(users.uid, uid)))
      .limit(1);

    return rows[0] ?? null;
  } catch (error) {
    console.error('Failed to get user project:', error);
    throw new Error('تعذر فتح المشروع المحفوظ.', { cause: error });
  }
}

export async function saveUserProject(
  uid: string,
  email: string,
  projectData: ProjectState,
  existingId?: number,
  displayName?: string | null,
  photoUrl?: string | null
): Promise<SavedProjectRecord> {
  const user = await getOrCreateUser(uid, email, displayName, photoUrl);
  const title = (projectData.title || 'مشروع فيديو جديد').trim().slice(0, 120);
  const aspectRatio = projectData.brand.aspectRatio || '9:16';
  const videoStyle = projectData.brand.videoStyle || 'whiteboard';
  const sceneCount = projectData.scenes.length;

  try {
    if (existingId && Number.isInteger(existingId) && existingId > 0) {
      const existingRow = await db
        .select({ id: projects.id, userId: projects.userId })
        .from(projects)
        .where(eq(projects.id, existingId))
        .limit(1);

      if (existingRow[0]) {
        assertResourceOwnership(
          existingRow[0].userId,
          user.id,
          'لا تملك صلاحية تعديل مشروع مملوك لمستخدم آخر.'
        );

        const updated = await db
          .update(projects)
          .set({
            title,
            aspectRatio,
            videoStyle,
            sceneCount,
            projectData,
            updatedAt: new Date(),
          })
          .where(and(eq(projects.id, existingId), eq(projects.userId, user.id)))
          .returning({
            id: projects.id,
            title: projects.title,
            aspectRatio: projects.aspectRatio,
            videoStyle: projects.videoStyle,
            sceneCount: projects.sceneCount,
            projectData: projects.projectData,
            createdAt: projects.createdAt,
            updatedAt: projects.updatedAt,
          });

        if (updated[0]) {
          return updated[0];
        }
      }
    }

    const inserted = await db
      .insert(projects)
      .values({
        userId: user.id,
        title,
        aspectRatio,
        videoStyle,
        sceneCount,
        projectData,
      })
      .returning({
        id: projects.id,
        title: projects.title,
        aspectRatio: projects.aspectRatio,
        videoStyle: projects.videoStyle,
        sceneCount: projects.sceneCount,
        projectData: projects.projectData,
        createdAt: projects.createdAt,
        updatedAt: projects.updatedAt,
      });

    return inserted[0];
  } catch (error) {
    if (error instanceof HttpForbiddenError) {
      throw error;
    }
    console.error('Failed to save user project:', error);
    throw new Error('تعذر حفظ المشروع. حاول مرة أخرى.', { cause: error });
  }
}

export async function deleteUserProject(
  uid: string,
  projectId: number
): Promise<boolean> {
  try {
    const requester = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    const existingRow = await db
      .select({ id: projects.id, userId: projects.userId })
      .from(projects)
      .where(eq(projects.id, projectId))
      .limit(1);

    if (!existingRow[0]) {
      return false;
    }

    assertResourceOwnership(
      existingRow[0].userId,
      requester[0]?.id ?? null,
      'لا تملك صلاحية حذف مشروع مملوك لمستخدم آخر.'
    );

    await db
      .delete(projects)
      .where(and(eq(projects.id, projectId), eq(projects.userId, existingRow[0].userId)));

    return true;
  } catch (error) {
    if (error instanceof HttpForbiddenError) {
      throw error;
    }
    console.error('Failed to delete user project:', error);
    throw new Error('تعذر حذف المشروع.', { cause: error });
  }
}
