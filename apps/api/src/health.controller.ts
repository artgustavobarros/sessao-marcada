import { Controller, Get } from "@nestjs/common";
import { Public } from "./auth/public.decorator";

@Controller()
export class HealthController {
  @Get("ping")
  @Public()
  ping() {
    return { response: "pong" };
  }
}
