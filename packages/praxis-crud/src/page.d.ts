export interface Page<T> {
    items: T[];
    page: number;
    size: number;
    total: number;
}
export interface CursorPage<T> {
    items: T[];
    nextCursor?: string;
}
