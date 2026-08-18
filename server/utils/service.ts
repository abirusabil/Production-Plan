/** Factory: merakit service dari singleton DB untuk dipakai route handler. */
import { getDb } from "./db";
import { PlanningRepository } from "./planningRepository";
import { PlanningService } from "./planningService";

export function getPlanningService(): PlanningService {
  return new PlanningService(new PlanningRepository(getDb()));
}
