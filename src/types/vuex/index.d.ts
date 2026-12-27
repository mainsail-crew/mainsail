import _Vue, { WatchOptions } from "vue";

// augment typings of Vue.js
import "./vue";
import type { RootActions } from "@/store/actionTypes";
import type { RootGetters } from "@/store/getterTypes";
import type { RootMutations } from "@/store/mutationTypes";

import { mapState, mapMutations, mapGetters, mapActions, createNamespacedHelpers } from "./helpers";
import createLogger from "./logger";

export * from "./helpers";
export * from "./logger";

export declare class Store<S, G = any, D = Dispatch, C = Commit> {
  constructor(options: StoreOptions<S>);

  readonly state: S;
  readonly getters: G;

  replaceState(state: S): void;

  dispatch: D;
  commit: C;

  subscribe<P extends MutationPayload>(fn: (mutation: P, state: S) => any, options?: SubscribeOptions): () => void;
  subscribeAction<P extends ActionPayload>(fn: SubscribeActionOptions<P, S>, options?: SubscribeOptions): () => void;
  watch<T>(getter: (state: S, getters: any) => T, cb: (value: T, oldValue: T) => void, options?: WatchOptions): () => void;

  registerModule<T>(path: string, module: Module<T, S>, options?: ModuleOptions): void;
  registerModule<T>(path: string[], module: Module<T, S>, options?: ModuleOptions): void;

  unregisterModule(path: string): void;
  unregisterModule(path: string[]): void;

  hasModule(path: string): boolean;
  hasModule(path: string[]): boolean;

  hotUpdate(options: {
    actions?: ActionTree<S, S>;
    mutations?: MutationTree<S>;
    getters?: GetterTree<S, S>;
    modules?: ModuleTree<S>;
  }): void;
}

export declare function install(Vue: typeof _Vue): void;

export interface Dispatch {
  (type: string, payload?: any, options?: DispatchOptions): Promise<any>;
  <P extends Payload>(payloadWithType: P, options?: DispatchOptions): Promise<any>;
}

export interface Commit {
  (type: string, payload?: any, options?: CommitOptions): void;
  <P extends Payload>(payloadWithType: P, options?: CommitOptions): void;
}

/** Payload of an action or a mutation as a tuple: `[]` (no payload), `[P]` (required) or `[P?]` (optional) */
type PayloadOf<F> = F extends (...args: infer A) => any
  ? A extends [any?] ? [] : A extends [any, ...infer P] ? P : [any?]
  : never;

/** Arguments after the name. The payload can only be omitted, when the handler has none or an optional one. */
type PayloadArgs<F, O> = PayloadOf<F> extends infer P
  ? P extends [] ? [payload?: undefined, options?: O]
  : P extends [any] ? [payload: P[0], options?: O]
  : P extends [any?] ? [payload?: P[0], options?: O]
  : never
  : never;

/** Same as PayloadArgs, but `{ root: true }` is required */
type RootPayloadArgs<F, O> = [payload: PayloadArgs<F, O>[0], options: O & { root: true }];

type ActionResult<F> = F extends (...args: any[]) => infer R ? Promise<Awaited<R>> : never;

/** `dispatch` of the store: checks the name and the payload and returns the type of the action */
export interface TypedDispatch<A> {
  <K extends keyof A & string>(type: K, ...args: PayloadArgs<A[K], DispatchOptions>): ActionResult<A[K]>;
}

/** `commit` of the store: checks the name and the payload */
export interface TypedCommit<M> {
  <K extends keyof M & string>(type: K, ...args: PayloadArgs<M[K], CommitOptions>): void;
}

/**
 * `dispatch` in actions. Only calls with `{ root: true }` are typed. Typing the local calls is not possible, because
 * the type of the actions would depend on itself.
 */
export interface ActionDispatch {
  (type: string, payload?: any, options?: DispatchOptions & { root?: false }): Promise<any>;
  <K extends keyof RootActions & string>(type: K, ...args: RootPayloadArgs<RootActions[K], DispatchOptions>): ActionResult<RootActions[K]>;
}

/** `commit` in actions: `M` are the mutations of the own module */
export interface ActionCommit<M> {
  <K extends keyof M & string>(type: K, ...args: PayloadArgs<M[K], CommitOptions & { root?: false }>): void;
  <K extends keyof RootMutations & string>(type: K, ...args: RootPayloadArgs<RootMutations[K], CommitOptions>): void;
}

export interface ActionContext<S, R, M = any> {
  dispatch: ActionDispatch;
  /** Not typed, when the mutations are unknown (`any`) */
  commit: 0 extends 1 & M ? Commit : ActionCommit<M>;
  state: S;
  getters: any;
  rootState: R;
  rootGetters: RootGetters;
}

export interface Payload {
  type: string;
}

export interface MutationPayload extends Payload {
  payload: any;
}

export interface ActionPayload extends Payload {
  payload: any;
}

export interface SubscribeOptions {
  prepend?: boolean
}

export type ActionSubscriber<P, S> = (action: P, state: S) => any;
export type ActionErrorSubscriber<P, S> = (action: P, state: S, error: Error) => any;

export interface ActionSubscribersObject<P, S> {
  before?: ActionSubscriber<P, S>;
  after?: ActionSubscriber<P, S>;
  error?: ActionErrorSubscriber<P, S>;
}

export type SubscribeActionOptions<P, S> = ActionSubscriber<P, S> | ActionSubscribersObject<P, S>;

export interface DispatchOptions {
  root?: boolean;
}

export interface CommitOptions {
  silent?: boolean;
  root?: boolean;
}

export interface StoreOptions<S> {
  state?: S | (() => S);
  getters?: GetterTree<S, S>;
  actions?: ActionTree<S, S>;
  mutations?: MutationTree<S>;
  modules?: ModuleTree<S>;
  plugins?: Plugin<S>[];
  strict?: boolean;
  devtools?: boolean;
}

export type ActionHandler<S, R, M = any> = (this: Store<R>, injectee: ActionContext<S, R, M>, payload?: any) => any;
export interface ActionObject<S, R, M = any> {
  root?: boolean;
  handler: ActionHandler<S, R, M>;
}

export type Getter<S, R> = (state: S, getters: any, rootState: R, rootGetters: any) => any;
export type Action<S, R, M = any> = ActionHandler<S, R, M> | ActionObject<S, R, M>;
export type Mutation<S> = (state: S, payload?: any) => any;
export type Plugin<S> = (store: Store<S>) => any;

export interface Module<S, R> {
  namespaced?: boolean;
  state?: S | (() => S);
  getters?: GetterTree<S, R>;
  actions?: ActionTree<S, R>;
  mutations?: MutationTree<S>;
  modules?: ModuleTree<R>;
}

export interface ModuleOptions {
  preserveState?: boolean;
}

export interface GetterTree<S, R> {
  [key: string]: Getter<S, R>;
}

export interface ActionTree<S, R, M = any> {
  [key: string]: Action<S, R, M>;
}

export interface MutationTree<S> {
  [key: string]: Mutation<S>;
}

export interface ModuleTree<R> {
  [key: string]: Module<any, R>;
}

export { createLogger }

declare const _default: {
  Store: typeof Store;
  install: typeof install;
  mapState: typeof mapState,
  mapMutations: typeof mapMutations,
  mapGetters: typeof mapGetters,
  mapActions: typeof mapActions,
  createNamespacedHelpers: typeof createNamespacedHelpers,
  createLogger: typeof createLogger
};
export default _default;
