import type { ParamMatcher } from '@sveltejs/kit';

/** `/2026`, `/players/12/2026`: the years the game has been played in. */
export const match: ParamMatcher = (param) => /^20(2[4-9]|[3-9]\d)$/.test(param);
