import { http, HttpResponse, type PathParams } from 'msw';
import { z } from 'zod';
import { Id, PHOTO_MEDIA_TYPES, Photo, PhotoMediaType, PhotoUpload } from '@studio-cockpit/schema';
import { withDatabase } from '../db/database.ts';
import { problemResponse, validationProblem, withProblemDetails } from '../platform/problem.ts';
import { detectMediaType, SIGNATURE_LENGTH } from './media-type.ts';
import {
  addPhoto,
  OrderNotFound,
  PhotoLimitReached,
  PhotoNotFound,
  readPhotoContent,
  readPhotos,
  removePhoto,
} from './photo-store.ts';

interface ResolverInfo {
  request: Request;
  params: PathParams;
}

const FILE_FIELD = 'file';

const UploadFileName = z.object({ file: Photo.shape.fileName });

function pathOf(request: Request): string {
  return new URL(request.url).pathname;
}

function notFound(request: Request) {
  return problemResponse(404, 'NOT_FOUND', pathOf(request));
}

async function readForm(request: Request): Promise<FormData | undefined> {
  try {
    return await request.formData();
  } catch {
    return undefined;
  }
}

function formInput(form: FormData | undefined): unknown {
  if (form === undefined) {
    return undefined;
  }
  return {
    file: form.get(FILE_FIELD) ?? undefined,
    width: form.get('width') ?? undefined,
    height: form.get('height') ?? undefined,
  };
}

function uploadedFile(form: FormData | undefined): File | undefined {
  const value = form?.get(FILE_FIELD);
  return value instanceof File ? value : undefined;
}

function isAllowedMediaType(mediaType: string): boolean {
  return PHOTO_MEDIA_TYPES.some((allowed) => allowed === mediaType);
}

async function hasForeignSignature(file: File | undefined): Promise<boolean> {
  if (file === undefined || file.size === 0 || !isAllowedMediaType(file.type)) {
    return false;
  }
  const head = new Uint8Array(await file.slice(0, SIGNATURE_LENGTH).arrayBuffer());
  return detectMediaType(head) !== file.type;
}

function isMediaTypeIssue(issue: z.core.$ZodIssue): boolean {
  return issue.path[0] === FILE_FIELD && issue.code === 'invalid_value';
}

function isFileSizeIssue(issue: z.core.$ZodIssue): boolean {
  return issue.path[0] === FILE_FIELD && issue.code === 'too_big' && issue.origin === 'file';
}

export const handlers = [
  http.get(
    '/api/orders/:orderId/photos',
    withProblemDetails(async ({ request, params }: ResolverInfo) => {
      const orderId = Id.safeParse(params.orderId, { reportInput: true });
      if (!orderId.success) {
        return notFound(request);
      }
      const photos = await withDatabase((database) => readPhotos(database, orderId.data));
      if (photos instanceof OrderNotFound) {
        return notFound(request);
      }
      return HttpResponse.json(photos);
    }),
  ),
  http.post(
    '/api/orders/:orderId/photos',
    withProblemDetails(async ({ request, params }: ResolverInfo) => {
      const orderId = Id.safeParse(params.orderId, { reportInput: true });
      if (!orderId.success) {
        return notFound(request);
      }
      const form = await readForm(request);
      const upload = PhotoUpload.safeParse(formInput(form), { reportInput: true });
      const file = uploadedFile(form);
      const fileName =
        file === undefined
          ? undefined
          : UploadFileName.safeParse({ file: file.name }, { reportInput: true });
      const issues = [
        ...(upload.success ? [] : upload.error.issues),
        ...(fileName === undefined || fileName.success ? [] : fileName.error.issues),
      ];
      if (issues.some(isMediaTypeIssue) || (await hasForeignSignature(file))) {
        return problemResponse(415, 'PHOTO_TYPE_NOT_ALLOWED', pathOf(request));
      }
      if (issues.some(isFileSizeIssue)) {
        return problemResponse(413, 'PHOTO_TOO_LARGE', pathOf(request));
      }
      if (!upload.success || issues.length > 0) {
        return validationProblem(new z.ZodError(issues));
      }
      const { file: content, width, height } = upload.data;
      const bytes = await content.arrayBuffer();
      const mediaType = PhotoMediaType.parse(content.type);
      const result = await withDatabase((database) =>
        addPhoto(
          database,
          { orderId: orderId.data, fileName: content.name, mediaType, width, height, bytes },
          () => new Date(),
        ),
      );
      if (result instanceof OrderNotFound) {
        return notFound(request);
      }
      if (result instanceof PhotoLimitReached) {
        return problemResponse(409, 'PHOTO_LIMIT_REACHED', pathOf(request));
      }
      return HttpResponse.json({ id: result.id }, { status: 201 });
    }),
  ),
  http.get(
    '/api/photos/:photoId/content',
    withProblemDetails(async ({ request, params }: ResolverInfo) => {
      const photoId = Id.safeParse(params.photoId, { reportInput: true });
      if (!photoId.success) {
        return notFound(request);
      }
      const content = await withDatabase((database) => readPhotoContent(database, photoId.data));
      if (content instanceof PhotoNotFound) {
        return notFound(request);
      }
      return new HttpResponse(content.bytes, {
        status: 200,
        headers: {
          'Content-Type': content.photo.mediaType,
          'Content-Length': String(content.bytes.byteLength),
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }),
  ),
  http.delete(
    '/api/photos/:photoId',
    withProblemDetails(async ({ request, params }: ResolverInfo) => {
      const photoId = Id.safeParse(params.photoId, { reportInput: true });
      if (!photoId.success) {
        return notFound(request);
      }
      const result = await withDatabase((database) => removePhoto(database, photoId.data));
      if (result instanceof PhotoNotFound) {
        return notFound(request);
      }
      return new HttpResponse(null, { status: 204 });
    }),
  ),
];
