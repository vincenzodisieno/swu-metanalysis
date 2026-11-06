import { isCardFacet } from '$shared/catalog';
import type { ParamMatcher } from '@sveltejs/kit';

/** `/cards/traits/…`, `/cards/keywords/…`, `/cards/artists/…`; see CARD_FACETS. */
export const match: ParamMatcher = (param) => isCardFacet(param);
