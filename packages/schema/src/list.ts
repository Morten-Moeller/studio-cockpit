import { z } from 'zod';

export const PAGE_SIZE_DEFAULT = 25;
export const PAGE_SIZE_MAX = 100;
export const SEARCH_TEXT_MAX = 100;

export const SortDirection = z.enum(['ASC', 'DESC']);

export type SortDirection = z.infer<typeof SortDirection>;

export const ListQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(PAGE_SIZE_MAX).default(PAGE_SIZE_DEFAULT),
  direction: SortDirection.default('ASC'),
});

export type ListQuery = z.infer<typeof ListQuery>;

export const SearchText = z.string().trim().max(SEARCH_TEXT_MAX);

export function Page<Item extends z.ZodType>(item: Item) {
  return z.object({
    items: z.array(item),
    page: z.number().int().min(1),
    pageSize: z.number().int().min(1).max(PAGE_SIZE_MAX),
    totalItems: z.number().int().min(0),
    totalPages: z.number().int().min(0),
  });
}

export interface Page<Item> {
  items: Item[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}
