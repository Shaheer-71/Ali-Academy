// src/services/lecture.service.ts
import { supabase } from '@/src/lib/supabase';
import { uploadToCloudinary } from '@/src/lib/cloudinary';
import { Lecture, LectureFormData } from '@/src/types/lectures';
import { Linking } from 'react-native';
import RNFS from 'react-native-fs';
import { viewDocument } from '@react-native-documents/viewer';
import * as FileSystem from '@/src/compat/file-system';
import * as Sharing from '@/src/compat/sharing';
import { sendPushNotification } from '../lib/notifications';

class LectureService {
    /**
     * Fetch lectures based on user enrollment
     */
    async fetchLectures(filters?: {
        classId?: string;
        subjectId?: string;
        userId?: string;
        role?: string;
    }) {
        try {
            const userId = filters?.userId;
            const role = filters?.role;

            if (!userId) {
                throw new Error('User ID is required');
            }

            if (!role) {
                throw new Error('User role is required');
            }

            // console.log(`🔍 Fetching lectures for ${role}:`, userId);

            if (role === 'superadmin') {
                // Superadmin: all lectures
                let query = supabase
                    .from('lectures')
                    .select('*, classes (name), subjects (name), profiles (full_name)')
                    .eq('is_active', true)
                    .order('created_at', { ascending: false });
                if (filters?.classId) query = query.eq('class_id', filters.classId);
                if (filters?.subjectId) query = query.eq('subject_id', filters.subjectId);
                const { data, error } = await query;
                if (error) throw error;
                return data ? await this.enhanceLecturesWithViewStatus(data, userId) : [];
            }

            if (role === 'teacher') {
                // ✅ For teachers, get from teacher_subject_enrollments
                const { data: enrollments, error: enrollmentError } = await supabase
                    .from('teacher_subject_enrollments')
                    .select('class_id, subject_id')
                    .eq('teacher_id', userId)
                    .eq('is_active', true);

                if (enrollmentError) {
                    console.warn('Enrollments fetch error:', enrollmentError);
                    throw new Error('Failed to fetch enrollments: ' + enrollmentError.message);
                }

                if (!enrollments || enrollments.length === 0) {
                    return [];
                }

                const classIds = [...new Set(enrollments.map(e => e.class_id))];
                const subjectIds = [...new Set(enrollments.map(e => e.subject_id))];

                let query = supabase
                    .from('lectures')
                    .select(`
                        *,
                        classes (name),
                        subjects (name),
                        profiles (full_name)
                    `)
                    .eq('is_active', true)
                    .in('class_id', classIds)
                    .in('subject_id', subjectIds)
                    .order('created_at', { ascending: false });

                if (filters?.classId) {
                    query = query.eq('class_id', filters.classId);
                }
                if (filters?.subjectId) {
                    query = query.eq('subject_id', filters.subjectId);
                }

                const { data, error } = await query;
                if (error) throw error;

                if (data && userId) {
                    return await this.enhanceLecturesWithViewStatus(data, userId);
                }

                return data || [];
            } else if (role === 'student') {
                // ✅ For students, get from student_subject_enrollments
                const { data: enrollments, error: enrollmentError } = await supabase
                    .from('student_subject_enrollments')
                    .select('class_id, subject_id')
                    .eq('student_id', userId)
                    .eq('is_active', true);

                if (enrollmentError) {
                    console.warn('Enrollments fetch error:', enrollmentError);
                    throw new Error('Failed to fetch enrollments: ' + enrollmentError.message);
                }

                if (!enrollments || enrollments.length === 0) {
                    return [];
                }

                const classIds = [...new Set(enrollments.map(e => e.class_id))];
                const subjectIds = [...new Set(enrollments.map(e => e.subject_id))];

                let query = supabase
                    .from('lectures')
                    .select(`
                        *,
                        classes (name),
                        subjects (name),
                        profiles (full_name)
                    `)
                    .eq('is_active', true)
                    .in('class_id', classIds)
                    .in('subject_id', subjectIds)
                    .order('created_at', { ascending: false });

                if (filters?.classId) {
                    query = query.eq('class_id', filters.classId);
                }
                if (filters?.subjectId) {
                    query = query.eq('subject_id', filters.subjectId);
                }

                const { data, error } = await query;
                if (error) throw error;

                if (data && userId) {
                    return await this.enhanceLecturesWithViewStatus(data, userId);
                }

                return data || [];
            }

            return [];
        } catch (error) {
            console.warn('Error fetching lectures:', error);
            throw error;
        }
    }

    /**
     * Fetch classes based on enrollment
     */
    async fetchClasses(userId?: string, role?: string) {
        try {
            if (!userId || !role) {
                throw new Error('User ID and role are required');
            }

            if (role === 'superadmin') {
                const { data, error } = await supabase.from('classes').select('*').order('name');
                if (error) throw error;
                return data || [];
            }

            if (role === 'teacher') {
                const { data: enrollments, error: enrollmentError } = await supabase
                    .from('teacher_subject_enrollments')
                    .select('class_id')
                    .eq('teacher_id', userId)
                    .eq('is_active', true);

                if (enrollmentError) throw enrollmentError;

                if (!enrollments || enrollments.length === 0) {
                    return [];
                }

                const classIds = [...new Set(enrollments.map(e => e.class_id))];

                const { data, error } = await supabase
                    .from('classes')
                    .select('*')
                    .in('id', classIds)
                    .order('name');

                if (error) throw error;
                return data || [];
            } else if (role === 'student') {
                const { data: enrollments, error: enrollmentError } = await supabase
                    .from('student_subject_enrollments')
                    .select('class_id')
                    .eq('student_id', userId)
                    .eq('is_active', true);

                if (enrollmentError) throw enrollmentError;

                if (!enrollments || enrollments.length === 0) {
                    return [];
                }

                const classIds = [...new Set(enrollments.map(e => e.class_id))];

                const { data, error } = await supabase
                    .from('classes')
                    .select('*')
                    .in('id', classIds)
                    .order('name');

                if (error) throw error;
                return data || [];
            }

            return [];
        } catch (error) {
            console.warn('Error fetching classes:', error);
            throw error;
        }
    }

    /**
     * Fetch subjects for a class based on enrollment
     */
    async fetchClassSubjects(classId: string, userId?: string, role?: string) {
        try {
            if (!userId || !role) {
                throw new Error('User ID and role are required');
            }


            if (role === 'superadmin' || role === 'teacher') {
                // Step 1: get all subjects for this class from classes_subjects
                const { data: classSubjects, error: csError } = await supabase
                    .from('classes_subjects')
                    .select('subject_id, subjects(id, name, description)')
                    .eq('class_id', classId)
                    .eq('is_active', true);
                if (csError) throw csError;

                let allSubjects = (classSubjects || [])
                    .map((e: any) => e.subjects)
                    .filter(Boolean);

                if (role === 'superadmin') {
                    return Array.from(new Map(allSubjects.map((s: any) => [s.id, s])).values());
                }

                // Step 2 (teacher): intersect with teacher_subject_enrollments
                const { data: teacherEnrollments, error: teError } = await supabase
                    .from('teacher_subject_enrollments')
                    .select('subject_id')
                    .eq('teacher_id', userId)
                    .eq('class_id', classId)
                    .eq('is_active', true);
                if (teError) throw teError;

                const teacherSubjectIds = new Set((teacherEnrollments || []).map((e: any) => e.subject_id));
                return allSubjects.filter((s: any) => teacherSubjectIds.has(s.id));
            } else if (role === 'student') {
                const { data: enrollments, error: enrollmentError } = await supabase
                    .from('student_subject_enrollments')
                    .select('subject_id')
                    .eq('student_id', userId)
                    .eq('class_id', classId)
                    .eq('is_active', true);

                if (enrollmentError) throw enrollmentError;

                if (!enrollments || enrollments.length === 0) {
                    return [];
                }

                const subjectIds = [...new Set(enrollments.map(e => e.subject_id))];

                const { data: subjects, error: subjectError } = await supabase
                    .from('subjects')
                    .select('id, name, description')
                    .in('id', subjectIds)
                    .eq('is_active', true);

                if (subjectError) throw subjectError;
                return subjects || [];
            }

            return [];
        } catch (error) {
            console.warn('Error fetching class subjects:', error);
            return [];
        }
    }

    /**
     * Fetch students enrolled in specific class + subject
     */
    async fetchClassStudents(classId: string, subjectId: string) {
        try {

            const { data: enrollments, error: enrollmentError } = await supabase
                .from('student_subject_enrollments')
                .select('student_id')
                .eq('class_id', classId)
                .eq('subject_id', subjectId)
                .eq('is_active', true);

            if (enrollmentError) throw enrollmentError;

            if (!enrollments || enrollments.length === 0) {
                return [];
            }

            const studentIds = [...new Set(enrollments.map(e => e.student_id))];

            const { data, error } = await supabase
                .from('profiles')
                .select('id, full_name, email')
                .in('id', studentIds)
                .eq('role', 'student')
                .order('full_name');

            if (error) throw error;
            return data || [];
        } catch (err) {
            console.warn("Error fetching students:", err);
            return [];
        }
    }

    /**
     * Upload a new lecture
     */
    async uploadLecture(formData: LectureFormData, uploaderId: string) {
        try {
            const fileUrl = formData.file ? (await uploadToCloudinary(formData.file)).secure_url : null;

            const { data: lecture, error } = await supabase
                .from('lectures')
                .insert({
                    title: formData.title.trim(),
                    description: formData.description?.trim() || null,
                    file_url: fileUrl,
                    file_name: formData.file?.name || null,
                    file_type: formData.file?.mimeType || null,
                    file_size: formData.file?.size || null,
                    youtube_link: formData.youtube_link?.trim() || null,
                    class_id: formData.class_id,
                    subject_id: formData.subject_id,
                    uploaded_by: uploaderId,
                    is_active: true,
                })
                .select()
                .single();

            if (error) throw error;

            await this.createAccessRecords(lecture.id, formData, uploaderId);

            // Fire notifications in background — return lecture immediately
            const lectureId = lecture.id;
            const lectureTitle = formData.title;
            const classId = formData.class_id;
            const subjectId = formData.subject_id;
            ;(async () => {
                try {
                    const { data: enrollments } = await supabase
                        .from('student_subject_enrollments')
                        .select('student_id')
                        .eq('class_id', classId)
                        .eq('subject_id', subjectId)
                        .eq('is_active', true);

                    if (!enrollments || enrollments.length === 0) return;

                    const studentIds = [...new Set(enrollments.map(e => e.student_id))];

                    const { data: notification } = await supabase
                        .from('notifications')
                        .insert([{
                            type: 'lecture_added',
                            title: `New Lecture – ${lectureTitle}`,
                            message: `A new lecture has been uploaded. Check the lectures section to view and download the material.`,
                            entity_type: 'lecture',
                            entity_id: lectureId,
                            created_by: uploaderId,
                            target_type: 'students',
                            target_id: classId,
                            priority: 'medium',
                        }])
                        .select('id')
                        .single();

                    if (!notification) return;

                    await supabase.from('notification_recipients').insert(
                        studentIds.map(sid => ({
                            notification_id: notification.id,
                            user_id: sid,
                            is_read: false,
                            is_deleted: false,
                        }))
                    );

                    // Push all students in parallel
                    await Promise.all(
                        studentIds.map(studentId =>
                            sendPushNotification({
                                userId: studentId,
                                title: `New Lecture – ${lectureTitle}`,
                                body: `A new lecture has been uploaded. Check the lectures section to view and download the material.`,
                                data: {
                                    type: 'lecture_added',
                                    notificationId: notification.id,
                                    lectureId,
                                    classId,
                                    subjectId,
                                },
                            }).catch(e => console.warn('Push error:', e))
                        )
                    );
                } catch (e) {
                    console.warn('Lecture notification error (non-fatal):', e);
                }
            })();

            return lecture;
        } catch (error) {
            console.warn('Upload error:', error);
            throw error;
        }
    }

    /**
     * ✅ NEW: Update lecture
     */
    async updateLecture(lectureId: string, updates: {
        title?: string;
        description?: string;
        youtube_link?: string;
    }) {
        try {
            const { data, error } = await supabase
                .from('lectures')
                .update({
                    title: updates.title?.trim(),
                    description: updates.description?.trim() || null,
                    youtube_link: updates.youtube_link?.trim() || null,
                    updated_at: new Date().toISOString(),
                })
                .eq('id', lectureId)
                .select()
                .single();

            if (error) throw error;
            return data;
        } catch (error) {
            console.warn('Update error:', error);
            throw error;
        }
    }

    /**
     * ✅ NEW: Delete lecture (soft delete)
     */
    async deleteLecture(lectureId: string) {
        try {
            const { error } = await supabase
                .from('lectures')
                .update({ is_active: false })
                .eq('id', lectureId);

            if (error) throw error;
            return true;
        } catch (error) {
            console.warn('Delete error:', error);
            throw error;
        }
    }

    private async createAccessRecords(
        lectureId: string,
        formData: LectureFormData,
        grantedBy: string
    ) {
        if (formData.access_type === 'class') {
            await supabase.from('lecture_access').insert({
                lecture_id: lectureId,
                class_id: formData.class_id,
                access_type: 'class',
                granted_by: grantedBy,
            });
        } else {
            const accessRecords = formData.selected_students.map(studentId => ({
                lecture_id: lectureId,
                user_id: studentId,
                access_type: 'individual' as const,
                granted_by: grantedBy,
            }));

            if (accessRecords.length > 0) {
                await supabase.from('lecture_access').insert(accessRecords);
            }
        }
    }

    async trackInteraction(
        lectureId: string,
        userId: string,
        type: 'view' | 'download'
    ) {
        try {
            await supabase.from('lecture_views').insert({
                lecture_id: lectureId,
                user_id: userId,
                view_type: type,
                viewed_at: new Date().toISOString(),
            });
        } catch (error) {
            console.warn('Error tracking interaction:', error);
        }
    }

    /**
     * Download the attachment to the cache and hand it to the device's own viewer
     * (PDF viewer, Docs, etc.). Opening the remote URL directly sends it to the
     * browser, which on Android just downloads PDFs instead of showing them.
     */
    async viewLecture(lecture: Lecture, userId: string) {
        await this.trackInteraction(lecture.id, userId, 'view');

        const url = lecture.file_url;
        const urlName = decodeURIComponent(url.split('?')[0].split('/').pop() || '');
        const fileName = (lecture.file_name || urlName || `${lecture.id}.pdf`).replace(/[^\w.\-]+/g, '_');
        const dir = `${RNFS.CachesDirectoryPath}/lectures`;
        const localPath = `${dir}/${lecture.id}-${fileName}`;

        if (!(await RNFS.exists(localPath))) {
            await RNFS.mkdir(dir);
            const result = await RNFS.downloadFile({ fromUrl: url, toFile: localPath }).promise;
            if (result.statusCode < 200 || result.statusCode >= 300) {
                await RNFS.unlink(localPath).catch(() => {});
                throw new Error(`Download failed (HTTP ${result.statusCode})`);
            }
        }

        try {
            await viewDocument({
                uri: `file://${localPath}`,
                mimeType: lecture.file_type || guessMimeType(fileName),
                headerTitle: lecture.title,
            });
        } catch (error) {
            // No app installed that can open this file type: fall back to the browser.
            console.warn('No viewer app for attachment, opening in browser:', error);
            await Linking.openURL(url);
        }
    }

    async openYouTubeLink(youtubeLink: string) {
        try {
            let url = youtubeLink.trim();
            if (!url.startsWith('http://') && !url.startsWith('https://')) {
                url = 'https://' + url;
            }
            if (!/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(url)) {
                throw new Error('Invalid YouTube URL');
            }
            // Open directly: canOpenURL gives false negatives on Android 11+ (package visibility).
            await Linking.openURL(url);
        } catch (error) {
            console.warn('Error opening YouTube link:', error);
            throw error;
        }
    }

    async downloadLecture(lecture: Lecture, userId: string) {
        await this.trackInteraction(lecture.id, userId, 'download');
        const fileUri = FileSystem.documentDirectory + lecture.file_name;
        const downloadResult = await FileSystem.downloadAsync(lecture.file_url, fileUri);

        if (downloadResult.status === 200) {
            if (await Sharing.isAvailableAsync()) {
                await Sharing.shareAsync(downloadResult.uri);
            }
            return downloadResult.uri;
        }
        throw new Error('Download failed');
    }

    async shareLecture(lecture: Lecture) {
        const message = `📚 ${lecture.title}\n\n` +
            `Subject: ${lecture.subjects?.name || 'N/A'}\n` +
            `Class: ${lecture.classes?.name || 'N/A'}\n` +
            `${lecture.description ? `\n${lecture.description}\n` : ''}` +
            `${lecture.youtube_link ? `\n🎥 YouTube: ${lecture.youtube_link}\n` : ''}` +
            `\n📎 File: ${lecture.file_url}`;

        await Sharing.shareAsync(lecture.file_url, {
            dialogTitle: lecture.title,
            mimeType: lecture.file_type,
        }).catch(() => {
            return Sharing.shareAsync(message);
        });
    }

    private async enhanceLecturesWithViewStatus(
        lectures: Lecture[],
        userId: string
    ): Promise<Lecture[]> {
        const lectureIds = lectures.map(l => l.id);

        const { data: viewData } = await supabase
            .from('lecture_views')
            .select('lecture_id, view_type')
            .in('lecture_id', lectureIds)
            .eq('user_id', userId);

        const viewMap = new Map();
        const downloadMap = new Map();

        viewData?.forEach(view => {
            if (view.view_type === 'view') {
                viewMap.set(view.lecture_id, true);
            } else if (view.view_type === 'download') {
                downloadMap.set(view.lecture_id, true);
            }
        });

        return lectures.map(lecture => ({
            ...lecture,
            file_url: normalizeFileUrl(lecture.file_url) as string,
            has_viewed: viewMap.has(lecture.id),
            has_downloaded: downloadMap.has(lecture.id),
        }));
    }
}

/**
 * Older uploads stored the whole Cloudinary response as a JSON string
 * ('{"secure_url":"https://...","public_id":...}') instead of the URL itself.
 * Return the plain URL either way.
 */
function normalizeFileUrl(value: unknown): string | null {
    if (!value) return null;
    if (typeof value === 'object') return (value as any).secure_url ?? null;
    const str = String(value).trim();
    if (str.startsWith('{')) {
        try {
            return JSON.parse(str).secure_url ?? null;
        } catch {
            return str;
        }
    }
    return str;
}

function guessMimeType(fileName: string): string | undefined {
    const ext = fileName.split('.').pop()?.toLowerCase();
    const types: Record<string, string> = {
        pdf: 'application/pdf',
        doc: 'application/msword',
        docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        ppt: 'application/vnd.ms-powerpoint',
        pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        xls: 'application/vnd.ms-excel',
        xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        png: 'image/png',
        txt: 'text/plain',
    };
    return ext ? types[ext] : undefined;
}

export const lectureService = new LectureService();