import { Goal } from "../models/Goal";

/**
 * How many goals a member can work on at once. People who already have more
 * keep them, but can't add or reopen one until they're under it.
 */
export const MAX_ACTIVE_GOALS = 3;

export async function activeGoalCount(userId: unknown) {
  return Goal.countDocuments({ userId, status: "active" });
}

export async function hasRoomForGoal(userId: unknown) {
  return (await activeGoalCount(userId)) < MAX_ACTIVE_GOALS;
}

export const GOAL_LIMIT_MESSAGE = `You can work on up to ${MAX_ACTIVE_GOALS} goals at once. Finish or archive one first.`;
