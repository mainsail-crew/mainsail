/**
 * Copy of the Vuex 3 typings (vuex/types) with these changes:
 * - vue.d.ts: `$store` is typed with the RootState, RootGetters, RootActions and RootMutations instead of `any`.
 * - index.d.ts: `Store` has type parameters for the getters, `dispatch` and `commit`.
 * - index.d.ts: `rootGetters`, `commit` and `dispatch` with `{ root: true }` are typed in actions. `ActionTree` has a type
 *   parameter for the mutations of the module. Local `dispatch` calls stay untyped (circular type).
 *   `rootGetters` in getters has to stay `any`, because RootGetters is inferred from the getters (circular type).
 * Vuex 3 doesn't allow to augment the type of `$store`, so the tsconfig maps `vuex` to this copy.
 * Update the copy, when Vuex is updated.
 */

import Vue, { ComponentOptions } from "vue";
import { Store, TypedCommit, TypedDispatch } from "./index";
import type { RootState } from "@/store/types";
import type { RootActions } from "@/store/actionTypes";
import type { RootGetters } from "@/store/getterTypes";
import type { RootMutations } from "@/store/mutationTypes";

declare module "vue/types/options" {
  interface ComponentOptions<V extends Vue> {
    store?: Store<any>;
  }
}

declare module "vue/types/vue" {
  interface Vue {
    $store: Store<RootState, RootGetters, TypedDispatch<RootActions>, TypedCommit<RootMutations>>;
  }
}
