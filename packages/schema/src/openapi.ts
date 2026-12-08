import { z } from 'zod';
import {
  createDocument,
  type ZodOpenApiOperationObject,
  type ZodOpenApiResponseObject,
  type ZodOpenApiResponsesObject,
} from 'zod-openapi';
import { Briefing, BriefingDraft, BriefingDraftInput, BriefingDraftListQuery } from './briefing.ts';
import { Customer, CustomerInput, CustomerListQuery } from './customer.ts';
import { Breakpoint, DashboardLayout, DashboardLayoutInput } from './dashboard.ts';
import { Page } from './list.ts';
import { Note, NoteInput, NoteListQuery } from './note.ts';
import { Order, OrderListItem, OrderListQuery, OrderPatch } from './order.ts';
import { PHOTO_MEDIA_TYPES, Photo, PhotoUpload } from './photo.ts';
import { Problem } from './problem.ts';
import { Created, Id } from './scalars.ts';
import { DemoStatus } from './status.ts';

const JSON_TYPE = 'application/json';
const PROBLEM_TYPE = 'application/problem+json';

function problem(id: string, description: string): ZodOpenApiResponseObject {
  return { id, description, content: { [PROBLEM_TYPE]: { schema: Problem } } };
}

const BadRequest = problem('BadRequest', 'Invalid input (VALIDATION_FAILED).');
const NotFound = problem('NotFound', 'The resource does not exist (NOT_FOUND).');
const InternalError = problem('InternalError', 'Unexpected error (INTERNAL_ERROR).');
const ServiceUnavailable = problem(
  'ServiceUnavailable',
  'The network simulator rejected the request (SERVICE_UNAVAILABLE).',
);
const RevisionConflict = problem(
  'RevisionConflict',
  'The draft has a newer revision (REVISION_CONFLICT).',
);
const PhotoLimitReached = problem(
  'PhotoLimitReached',
  'The order has the maximum number of photos (PHOTO_LIMIT_REACHED).',
);
const PhotoTooLarge = problem('PhotoTooLarge', 'The file is too large (PHOTO_TOO_LARGE).');
const PhotoTypeNotAllowed = problem(
  'PhotoTypeNotAllowed',
  'The media type is not allowed (PHOTO_TYPE_NOT_ALLOWED).',
);

function json(description: string, schema: z.ZodType): ZodOpenApiResponseObject {
  return { description, content: { [JSON_TYPE]: { schema } } };
}

const CreatedResponse = json('Created. The body has the id of the new resource.', Created);
const NoContent: ZodOpenApiResponseObject = { description: 'Done. No body.' };

function operation(
  operationId: string,
  responses: ZodOpenApiResponsesObject,
  request: Omit<ZodOpenApiOperationObject, 'operationId' | 'responses'> = {},
): ZodOpenApiOperationObject {
  return {
    operationId,
    ...request,
    responses: { ...responses, '500': InternalError, '503': ServiceUnavailable },
  };
}

function body(schema: z.ZodType) {
  return { required: true, content: { [JSON_TYPE]: { schema } } };
}

const customerPath = z.object({ customerId: Id });
const orderPath = z.object({ orderId: Id });
const draftPath = z.object({ draftId: Id });
const layoutPath = z.object({ breakpoint: Breakpoint });
const notePath = z.object({ noteId: Id });
const photoPath = z.object({ photoId: Id });

const photoContent = Object.fromEntries(
  PHOTO_MEDIA_TYPES.map((mediaType) => [
    mediaType,
    { schema: { type: 'string' as const, format: 'binary' } },
  ]),
);

export function createOpenApiDocument() {
  return createDocument({
    openapi: '3.1.0',
    info: {
      title: 'studio-cockpit API',
      version: '1.0.0',
      description: 'HTTP API of studio-cockpit. Generated from the Zod schemas in packages/schema.',
    },
    paths: {
      '/api/status': {
        get: operation('getStatus', { '200': json('Status of the demo.', DemoStatus) }),
      },
      '/api/customers': {
        get: operation(
          'listCustomers',
          { '200': json('One page of customers.', Page(Customer)), '400': BadRequest },
          { requestParams: { query: CustomerListQuery } },
        ),
        post: operation(
          'createCustomer',
          { '201': CreatedResponse, '400': BadRequest },
          { requestBody: body(CustomerInput) },
        ),
      },
      '/api/customers/{customerId}': {
        get: operation(
          'getCustomer',
          { '200': json('The customer.', Customer), '404': NotFound },
          { requestParams: { path: customerPath } },
        ),
      },
      '/api/orders': {
        get: operation(
          'listOrders',
          { '200': json('One page of orders.', Page(OrderListItem)), '400': BadRequest },
          { requestParams: { query: OrderListQuery } },
        ),
      },
      '/api/orders/{orderId}': {
        get: operation(
          'getOrder',
          { '200': json('The order.', Order), '404': NotFound },
          { requestParams: { path: orderPath } },
        ),
        patch: operation(
          'patchOrder',
          { '204': NoContent, '400': BadRequest, '404': NotFound },
          { requestParams: { path: orderPath }, requestBody: body(OrderPatch) },
        ),
      },
      '/api/briefing-drafts': {
        get: operation(
          'listBriefingDrafts',
          { '200': json('One page of briefing drafts.', Page(BriefingDraft)), '400': BadRequest },
          { requestParams: { query: BriefingDraftListQuery } },
        ),
      },
      '/api/briefing-drafts/{draftId}': {
        get: operation(
          'getBriefingDraft',
          { '200': json('The briefing draft.', BriefingDraft), '404': NotFound },
          { requestParams: { path: draftPath } },
        ),
        put: operation(
          'putBriefingDraft',
          {
            '201': CreatedResponse,
            '204': NoContent,
            '400': BadRequest,
            '409': RevisionConflict,
          },
          { requestParams: { path: draftPath }, requestBody: body(BriefingDraftInput) },
        ),
        delete: operation(
          'deleteBriefingDraft',
          { '204': NoContent, '404': NotFound },
          { requestParams: { path: draftPath } },
        ),
      },
      '/api/briefing-drafts/{draftId}/submit': {
        post: operation(
          'submitBriefingDraft',
          {
            '201': json('Created. The body has the id of the new order.', Created),
            '400': BadRequest,
            '404': NotFound,
          },
          { requestParams: { path: draftPath } },
        ),
      },
      '/api/dashboard-layouts/{breakpoint}': {
        get: operation(
          'getDashboardLayout',
          { '200': json('The dashboard layout.', DashboardLayout), '404': NotFound },
          { requestParams: { path: layoutPath } },
        ),
        put: operation(
          'putDashboardLayout',
          { '204': NoContent, '400': BadRequest },
          { requestParams: { path: layoutPath }, requestBody: body(DashboardLayoutInput) },
        ),
      },
      '/api/notes': {
        get: operation(
          'listNotes',
          { '200': json('One page of notes.', Page(Note)), '400': BadRequest },
          { requestParams: { query: NoteListQuery } },
        ),
      },
      '/api/notes/{noteId}': {
        put: operation(
          'putNote',
          { '201': CreatedResponse, '204': NoContent, '400': BadRequest },
          { requestParams: { path: notePath }, requestBody: body(NoteInput) },
        ),
        delete: operation(
          'deleteNote',
          { '204': NoContent, '404': NotFound },
          { requestParams: { path: notePath } },
        ),
      },
      '/api/orders/{orderId}/photos': {
        get: operation(
          'listPhotos',
          { '200': json('The photos of the order.', z.array(Photo)), '404': NotFound },
          { requestParams: { path: orderPath } },
        ),
        post: operation(
          'uploadPhoto',
          {
            '201': CreatedResponse,
            '400': BadRequest,
            '404': NotFound,
            '409': PhotoLimitReached,
            '413': PhotoTooLarge,
            '415': PhotoTypeNotAllowed,
          },
          {
            requestParams: { path: orderPath },
            requestBody: {
              required: true,
              content: { 'multipart/form-data': { schema: PhotoUpload } },
            },
          },
        ),
      },
      '/api/photos/{photoId}/content': {
        get: operation(
          'getPhotoContent',
          {
            '200': {
              description: 'The bytes of the photo with its media type.',
              content: photoContent,
            },
            '404': NotFound,
          },
          { requestParams: { path: photoPath } },
        ),
      },
      '/api/photos/{photoId}': {
        delete: operation(
          'deletePhoto',
          { '204': NoContent, '404': NotFound },
          { requestParams: { path: photoPath } },
        ),
      },
    },
    components: {
      schemas: {
        Customer,
        CustomerInput,
        Order,
        OrderListItem,
        OrderPatch,
        Briefing,
        BriefingDraft,
        BriefingDraftInput,
        DashboardLayout,
        DashboardLayoutInput,
        Note,
        NoteInput,
        Photo,
        PhotoUpload,
        Problem,
        DemoStatus,
        Created,
      },
    },
  });
}
