import {
  Injectable,
  type PipeTransform,
  UnprocessableEntityException,
} from "@nestjs/common";
import type { ZodIssue, ZodSchema } from "zod";

@Injectable()
export class ZodValidationPipe implements PipeTransform {
  constructor(private readonly schema: ZodSchema) {}

  transform(value: unknown) {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new UnprocessableEntityException(
        result.error.issues.map((e: ZodIssue) => ({
          field: e.path.join("."),
          message: e.message,
        }))
      );
    }
    return result.data;
  }
}
