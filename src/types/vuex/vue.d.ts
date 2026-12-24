/**
 * Copy of the Vuex 3 typings (vuex/types) with these changes:
 * - vue.d.ts: `$store` is typed with the RootState and the RootGetters instead of `any`.
 * - index.d.ts: `Store` has a type parameter for the getters and `rootGetters` is typed in actions.
 *   `rootGetters` in getters has to stay `any`, because RootGetters is inferred from the getters (circular type).
 * Vuex 3 doesn't allow to augment the type of `$store`, so the tsconfig maps `vuex` to this copy.
 * Update the copy, when Vuex is updated.
 */

import Vue, { ComponentOptions } from "vue";
import { Store } from "./index";
import type { RootState } from "@/store/types";
import type { RootGetters } from "@/store/getterTypes";

declare module "vue/types/options" {
  interface ComponentOptions<V extends Vue> {
    store?: Store<any>;
  }
}

declare module "vue/types/vue" {
  interface Vue {
    $store: Store<RootState, RootGetters>;
  }
}
