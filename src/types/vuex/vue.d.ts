/**
 * Copy of the Vuex 3 typings (vuex/types), only this file is changed:
 * `$store` is typed with the RootState instead of `any`.
 * Vuex 3 doesn't allow to augment the type of `$store`, so the tsconfig maps `vuex` to this copy.
 * Update the copy, when Vuex is updated.
 */

import Vue, { ComponentOptions } from "vue";
import { Store } from "./index";
import type { RootState } from "@/store/types";

declare module "vue/types/options" {
  interface ComponentOptions<V extends Vue> {
    store?: Store<any>;
  }
}

declare module "vue/types/vue" {
  interface Vue {
    $store: Store<RootState>;
  }
}
