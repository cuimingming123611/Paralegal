import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class PageQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  pageSize?: number;

  @IsOptional() @IsString()
  keyword?: string;
}

export function pageArgs(q: PageQuery) {
  const pageSize = q.pageSize ?? 20;
  return { skip: ((q.page ?? 1) - 1) * pageSize, take: pageSize };
}
