/**
 * Official Documentation:
 * - Monaco Editor TypeScript Extra Libs: https://microsoft.github.io/monaco-editor/typedoc/interfaces/languages.typescript.LanguageServiceDefaults.html
 * - React TypeScript Guide: https://react.dev/learn/typescript
 * - React Synthetic Events Reference: https://react.dev/reference/react-dom/components/common#react-event-object
 * - ReactDOM APIs (createPortal): https://react.dev/reference/react-dom/createPortal
 * - Lucide React Icons: https://lucide.dev/guide/packages/lucide-react
 */

/**
 * Lightweight, comprehensive React 19 type declarations registered inside Monaco Editor.
 * Provides standard React event types (including DragEvent, MouseEvent, ChangeEvent,
 * KeyboardEvent, FocusEvent, PointerEvent, TouchEvent, ClipboardEvent, etc.), hooks,
 * refs, state setters, and HTML/SVG prop helpers without bundling ~800 KB of @types/react + csstype.
 */
export const REACT_TYPES_DECLARATION = `
declare namespace React {
  // Core element, component, and ref types
  export type Key = string | number | bigint;
  export type ReactText = string | number;
  export type ReactChild = ReactElement | ReactText;
  export type ReactNode = any;
  export type ReactElement<P = any, T = any> = any;
  export type ReactPortal = any;
  export type JSXElementConstructor<P = any> = ((props: P) => any) | (new (props: P) => any);
  export type ElementType<P = any> = string | JSXElementConstructor<P>;
  export type ComponentType<P = any> = FC<P> | (new (props: P) => any);
  export type FunctionComponent<P = any> = (props: P) => any;
  export type FC<P = any> = FunctionComponent<P>;
  export type PropsWithChildren<P = unknown> = P & { children?: ReactNode };
  export type PropsWithRef<P = unknown> = P & { ref?: Ref<any> };
  export type ComponentProps<T = any> = Record<string, any>;
  export type ComponentPropsWithoutRef<T = any> = Record<string, any>;
  export type ComponentPropsWithRef<T = any> = Record<string, any>;

  export interface MutableRefObject<T> {
    current: T;
  }
  export interface RefObject<T> {
    current: T;
  }
  export type RefCallback<T> = (instance: T | null) => void | (() => void);
  export type Ref<T = any> = RefCallback<T> | RefObject<T | null> | MutableRefObject<T | null> | null;
  export type ForwardedRef<T = any> = Ref<T>;
  export type LegacyRef<T = any> = string | Ref<T>;

  export type CSSProperties = Record<string, any>;
  export type SetStateAction<S> = S | ((prevState: S) => S);
  export type Dispatch<A> = (value: A) => void;
  export type Reducer<S, A> = (prevState: S, action: A) => S;
  export type ReducerState<R extends Reducer<any, any>> = R extends Reducer<infer S, any> ? S : never;
  export type ReducerAction<R extends Reducer<any, any>> = R extends Reducer<any, infer A> ? A : never;

  export interface Provider<T> {
    (props: { value: T; children?: ReactNode }): ReactElement | null;
  }
  export interface Consumer<T> {
    (props: { children: (value: T) => ReactNode }): ReactElement | null;
  }
  export interface Context<T> {
    Provider: Provider<T>;
    Consumer: Consumer<T>;
    displayName?: string;
  }

  export interface ErrorInfo {
    componentStack?: string | null;
    digest?: string | null;
  }

  // Standard HTML and SVG attribute helper types
  export interface HTMLAttributes<T = HTMLElement> {
    [key: string]: any;
  }
  export interface AllHTMLAttributes<T = HTMLElement> extends HTMLAttributes<T> {}
  export interface InputHTMLAttributes<T = HTMLInputElement> extends HTMLAttributes<T> {}
  export interface ButtonHTMLAttributes<T = HTMLButtonElement> extends HTMLAttributes<T> {}
  export interface SelectHTMLAttributes<T = HTMLSelectElement> extends HTMLAttributes<T> {}
  export interface TextareaHTMLAttributes<T = HTMLTextAreaElement> extends HTMLAttributes<T> {}
  export interface FormHTMLAttributes<T = HTMLFormElement> extends HTMLAttributes<T> {}
  export interface AnchorHTMLAttributes<T = HTMLAnchorElement> extends HTMLAttributes<T> {}
  export interface ImgHTMLAttributes<T = HTMLImageElement> extends HTMLAttributes<T> {}
  export interface TableHTMLAttributes<T = HTMLTableElement> extends HTMLAttributes<T> {}
  export interface TdHTMLAttributes<T = HTMLTableCellElement> extends HTMLAttributes<T> {}
  export interface ThHTMLAttributes<T = HTMLTableCellElement> extends HTMLAttributes<T> {}
  export interface LabelHTMLAttributes<T = HTMLLabelElement> extends HTMLAttributes<T> {}
  export interface CanvasHTMLAttributes<T = HTMLCanvasElement> extends HTMLAttributes<T> {}
  export interface IframeHTMLAttributes<T = HTMLIFrameElement> extends HTMLAttributes<T> {}
  export interface SVGAttributes<T = SVGElement> {
    [key: string]: any;
  }
  export type SVGProps<T = SVGSVGElement> = SVGAttributes<T>;
  export type DetailedHTMLProps<E extends HTMLAttributes<T>, T> = E & { ref?: Ref<T> };

  // React Synthetic Event hierarchy (typed common fields + index signature for flexibility)
  export interface BaseSyntheticEvent<E = any, C = any, T = any> {
    nativeEvent: E;
    currentTarget: C;
    target: T;
    bubbles: boolean;
    cancelable: boolean;
    defaultPrevented: boolean;
    eventPhase: number;
    isTrusted: boolean;
    preventDefault(): void;
    isDefaultPrevented(): boolean;
    stopPropagation(): void;
    isPropagationStopped(): boolean;
    persist(): void;
    timeStamp: number;
    type: string;
    [key: string]: any;
  }

  export interface SyntheticEvent<T = Element, E = any>
    extends BaseSyntheticEvent<E, EventTarget & T, any> {}

  export interface UIEvent<T = Element, E = any> extends SyntheticEvent<T, E> {
    detail: number;
    view: any;
  }

  export interface MouseEvent<T = Element, E = any> extends UIEvent<T, E> {
    altKey: boolean;
    button: number;
    buttons: number;
    clientX: number;
    clientY: number;
    ctrlKey: boolean;
    getModifierState(key: string): boolean;
    metaKey: boolean;
    movementX: number;
    movementY: number;
    pageX: number;
    pageY: number;
    relatedTarget: EventTarget | null;
    screenX: number;
    screenY: number;
    shiftKey: boolean;
  }

  export interface DragEvent<T = Element> extends MouseEvent<T, any> {
    dataTransfer: DataTransfer;
  }

  export interface PointerEvent<T = Element> extends MouseEvent<T, any> {
    pointerId: number;
    pressure: number;
    tangentialPressure: number;
    tiltX: number;
    tiltY: number;
    twist: number;
    width: number;
    height: number;
    pointerType: 'mouse' | 'pen' | 'touch' | string;
    isPrimary: boolean;
  }

  export interface WheelEvent<T = Element> extends MouseEvent<T, any> {
    deltaMode: number;
    deltaX: number;
    deltaY: number;
    deltaZ: number;
  }

  export interface TouchEvent<T = Element> extends UIEvent<T, any> {
    altKey: boolean;
    changedTouches: TouchList;
    ctrlKey: boolean;
    getModifierState(key: string): boolean;
    metaKey: boolean;
    shiftKey: boolean;
    targetTouches: TouchList;
    touches: TouchList;
  }

  export interface KeyboardEvent<T = Element> extends UIEvent<T, any> {
    altKey: boolean;
    charCode: number;
    code: string;
    ctrlKey: boolean;
    getModifierState(key: string): boolean;
    key: string;
    keyCode: number;
    locale: string;
    location: number;
    metaKey: boolean;
    repeat: boolean;
    shiftKey: boolean;
    which: number;
  }

  export interface FocusEvent<T = Element, RelatedTarget = Element> extends SyntheticEvent<T, any> {
    relatedTarget: (EventTarget & RelatedTarget) | null;
    target: EventTarget & T;
  }

  export interface FormEvent<T = Element> extends SyntheticEvent<T, any> {}

  export interface InvalidEvent<T = Element> extends SyntheticEvent<T, any> {
    target: EventTarget & T;
  }

  export interface ChangeEvent<T = Element> extends SyntheticEvent<T, any> {
    target: EventTarget & T;
  }

  export interface ClipboardEvent<T = Element> extends SyntheticEvent<T, any> {
    clipboardData: DataTransfer;
  }

  export interface CompositionEvent<T = Element> extends SyntheticEvent<T, any> {
    data: string;
  }

  export interface AnimationEvent<T = Element> extends SyntheticEvent<T, any> {
    animationName: string;
    elapsedTime: number;
    pseudoElement: string;
  }

  export interface TransitionEvent<T = Element> extends SyntheticEvent<T, any> {
    elapsedTime: number;
    propertyName: string;
    pseudoElement: string;
  }

  export interface ToggleEvent<T = Element> extends SyntheticEvent<T, any> {
    oldState: 'closed' | 'open' | string;
    newState: 'closed' | 'open' | string;
  }

  // Event handler function types
  export type EventHandler<E extends SyntheticEvent<any> = SyntheticEvent<any>> = (event: E) => void;
  export type ReactEventHandler<T = Element> = EventHandler<SyntheticEvent<T>>;
  export type UIEventHandler<T = Element> = EventHandler<UIEvent<T>>;
  export type MouseEventHandler<T = Element> = EventHandler<MouseEvent<T>>;
  export type DragEventHandler<T = Element> = EventHandler<DragEvent<T>>;
  export type PointerEventHandler<T = Element> = EventHandler<PointerEvent<T>>;
  export type WheelEventHandler<T = Element> = EventHandler<WheelEvent<T>>;
  export type TouchEventHandler<T = Element> = EventHandler<TouchEvent<T>>;
  export type KeyboardEventHandler<T = Element> = EventHandler<KeyboardEvent<T>>;
  export type FocusEventHandler<T = Element> = EventHandler<FocusEvent<T>>;
  export type FormEventHandler<T = Element> = EventHandler<FormEvent<T>>;
  export type ChangeEventHandler<T = Element> = EventHandler<ChangeEvent<T>>;
  export type ClipboardEventHandler<T = Element> = EventHandler<ClipboardEvent<T>>;
  export type CompositionEventHandler<T = Element> = EventHandler<CompositionEvent<T>>;
  export type AnimationEventHandler<T = Element> = EventHandler<AnimationEvent<T>>;
  export type TransitionEventHandler<T = Element> = EventHandler<TransitionEvent<T>>;

  // React Hooks (including parameterless overloads and React 19 hooks)
  export function useState<S>(initialState: S | (() => S)): [S, Dispatch<SetStateAction<S>>];
  export function useState<S = undefined>(): [S | undefined, Dispatch<SetStateAction<S | undefined>>];
  export function useEffect(effect: () => void | (() => void), deps?: readonly any[]): void;
  export function useLayoutEffect(effect: () => void | (() => void), deps?: readonly any[]): void;
  export function useInsertionEffect(effect: () => void | (() => void), deps?: readonly any[]): void;
  export function useMemo<T>(factory: () => T, deps: readonly any[] | undefined): T;
  export function useCallback<T extends (...args: any[]) => any>(callback: T, deps: readonly any[]): T;
  export function useRef<T>(initialValue: T): MutableRefObject<T>;
  export function useRef<T>(initialValue: T | null): MutableRefObject<T | null>;
  export function useRef<T = undefined>(): MutableRefObject<T | undefined>;
  export function useContext<T>(context: Context<T>): T;
  export function useReducer<S, A>(reducer: Reducer<S, A>, initialState: S): [S, Dispatch<A>];
  export function useReducer<S, A, I>(reducer: Reducer<S, A>, initialArg: I, init: (arg: I) => S): [S, Dispatch<A>];
  export function useId(): string;
  export function useTransition(): [boolean, (callback: () => void) => void];
  export function useDeferredValue<T>(value: T, initialValue?: T): T;
  export function useImperativeHandle<T, R extends T>(
    ref: Ref<T> | undefined,
    init: () => R,
    deps?: readonly any[]
  ): void;
  export function useSyncExternalStore<Snapshot>(
    subscribe: (onStoreChange: () => void) => () => void,
    getSnapshot: () => Snapshot,
    getServerSnapshot?: () => Snapshot
  ): Snapshot;
  export function useDebugValue<T>(value: T, format?: (value: T) => any): void;
  export function useActionState<State, Payload = any>(
    action: (state: Awaited<State>, payload: Payload) => State | Promise<State>,
    initialState: Awaited<State>,
    permalink?: string
  ): [Awaited<State>, (payload: Payload) => void, boolean];
  export function useOptimistic<State, Action = State>(
    passthrough: State,
    reducer?: (state: State, action: Action) => State
  ): [State, (action: Action) => void];
  export function use<T>(usable: Promise<T> | Context<T>): T;

  // Component & Element APIs
  export function createElement(type: any, props?: any, ...children: any[]): any;
  export function cloneElement(element: ReactElement, props?: Record<string, any>, ...children: any[]): ReactElement;
  export function isValidElement<P = any>(object: any): object is ReactElement<P>;
  export function createContext<T>(defaultValue: T): Context<T>;
  export function createRef<T>(): RefObject<T | null>;
  export function memo<P extends object>(
    Component: ComponentType<P>,
    propsAreEqual?: (prevProps: Readonly<P>, nextProps: Readonly<P>) => boolean
  ): FC<P>;
  export function forwardRef<T, P = {}>(
    render: (props: P, ref: ForwardedRef<T>) => ReactNode
  ): FC<P & { ref?: Ref<T> }>;
  export function lazy<T extends ComponentType<any>>(factory: () => Promise<{ default: T }>): T;
  export function startTransition(scope: () => void): void;

  export const Children: {
    map<T, C>(children: C | readonly C[], fn: (child: C, index: number) => T): T[];
    forEach<C>(children: C | readonly C[], fn: (child: C, index: number) => void): void;
    count(children: any): number;
    only<C>(children: C): C;
    toArray(children: ReactNode): ReactNode[];
  };

  export const Fragment: any;
  export const Suspense: FC<{ fallback?: ReactNode; children?: ReactNode }>;
  export const StrictMode: FC<{ children?: ReactNode }>;
  export const version: string;

  export class Component<P = {}, S = {}> {
    props: Readonly<P>;
    state: Readonly<S>;
    constructor(props: P);
    setState(
      state: Partial<S> | ((prevState: Readonly<S>, props: Readonly<P>) => Partial<S> | null),
      callback?: () => void
    ): void;
    forceUpdate(callback?: () => void): void;
    render(): ReactNode;
  }

  export class PureComponent<P = {}, S = {}> extends Component<P, S> {}
}

declare module 'react' {
  export = React;
}

declare module 'react/jsx-runtime' {
  export const jsx: any;
  export const jsxs: any;
  export const Fragment: any;
}

declare module 'react/jsx-dev-runtime' {
  export const jsxDEV: any;
  export const Fragment: any;
}

declare namespace JSX {
  interface IntrinsicElements {
    [elemName: string]: any;
  }
  interface Element {
    [key: string]: any;
  }
}
`;

/**
 * Lightweight ReactDOM type declarations for Monaco Editor so components
 * importing createPortal or flushSync from 'react-dom' type-check cleanly.
 */
export const REACT_DOM_TYPES_DECLARATION = `
declare module 'react-dom' {
  import * as React from 'react';
  export function createPortal(
    children: React.ReactNode,
    container: Element | DocumentFragment,
    key?: React.Key | null
  ): React.ReactPortal;
  export function flushSync<R>(fn: () => R): R;
  export const version: string;
}

declare module 'react-dom/client' {
  import * as React from 'react';
  export interface Root {
    render(children: React.ReactNode): void;
    unmount(): void;
  }
  export function createRoot(container: Element | DocumentFragment, options?: any): Root;
  export function hydrateRoot(container: Element | Document, initialChildren: React.ReactNode, options?: any): Root;
}
`;

export const LUCIDE_TYPES_DECLARATION = `
declare module 'lucide-react' {
  import * as React from 'react';

  export interface LucideProps {
    size?: string | number;
    color?: string;
    strokeWidth?: string | number;
    className?: string;
    style?: any;
    onClick?: (e?: any) => void;
    [key: string]: any;
  }

  export type LucideIcon = React.FC<LucideProps>;

  // Lucide React Icons
  export const Activity: LucideIcon;
  export const AlertCircle: LucideIcon;
  export const AlertOctagon: LucideIcon;
  export const AlertTriangle: LucideIcon;
  export const ArrowDown: LucideIcon;
  export const ArrowDownLeft: LucideIcon;
  export const ArrowDownRight: LucideIcon;
  export const ArrowLeft: LucideIcon;
  export const ArrowRight: LucideIcon;
  export const ArrowUp: LucideIcon;
  export const ArrowUpDown: LucideIcon;
  export const ArrowUpLeft: LucideIcon;
  export const ArrowUpRight: LucideIcon;
  export const BarChart: LucideIcon;
  export const BarChart2: LucideIcon;
  export const BarChart3: LucideIcon;
  export const Bell: LucideIcon;
  export const BellOff: LucideIcon;
  export const Bold: LucideIcon;
  export const Book: LucideIcon;
  export const BookOpen: LucideIcon;
  export const Bookmark: LucideIcon;
  export const Box: LucideIcon;
  export const Boxes: LucideIcon;
  export const Briefcase: LucideIcon;
  export const Calendar: LucideIcon;
  export const Camera: LucideIcon;
  export const Check: LucideIcon;
  export const CheckCircle: LucideIcon;
  export const CheckCircle2: LucideIcon;
  export const CheckSquare: LucideIcon;
  export const ChevronDown: LucideIcon;
  export const ChevronLeft: LucideIcon;
  export const ChevronRight: LucideIcon;
  export const ChevronUp: LucideIcon;
  export const ChevronsDown: LucideIcon;
  export const ChevronsLeft: LucideIcon;
  export const ChevronsRight: LucideIcon;
  export const ChevronsUp: LucideIcon;
  export const Circle: LucideIcon;
  export const Clock: LucideIcon;
  export const Cloud: LucideIcon;
  export const CloudDownload: LucideIcon;
  export const CloudOff: LucideIcon;
  export const CloudRain: LucideIcon;
  export const CloudSnow: LucideIcon;
  export const CloudUpload: LucideIcon;
  export const Code: LucideIcon;
  export const Code2: LucideIcon;
  export const Columns: LucideIcon;
  export const Command: LucideIcon;
  export const Compass: LucideIcon;
  export const Copy: LucideIcon;
  export const CornerDownLeft: LucideIcon;
  export const CornerDownRight: LucideIcon;
  export const CornerLeftDown: LucideIcon;
  export const CornerLeftUp: LucideIcon;
  export const CornerRightDown: LucideIcon;
  export const CornerRightUp: LucideIcon;
  export const CornerUpLeft: LucideIcon;
  export const CornerUpRight: LucideIcon;
  export const Cpu: LucideIcon;
  export const CreditCard: LucideIcon;
  export const Crop: LucideIcon;
  export const Crosshair: LucideIcon;
  export const Database: LucideIcon;
  export const Delete: LucideIcon;
  export const Disc: LucideIcon;
  export const DollarSign: LucideIcon;
  export const Download: LucideIcon;
  export const DownloadCloud: LucideIcon;
  export const Edit: LucideIcon;
  export const Edit2: LucideIcon;
  export const Edit3: LucideIcon;
  export const ExternalLink: LucideIcon;
  export const Eye: LucideIcon;
  export const EyeOff: LucideIcon;
  export const File: LucideIcon;
  export const FileCheck: LucideIcon;
  export const FileCode: LucideIcon;
  export const FileDigit: LucideIcon;
  export const FilePlus: LucideIcon;
  export const FileQuestion: LucideIcon;
  export const FileSpreadsheet: LucideIcon;
  export const FileText: LucideIcon;
  export const Files: LucideIcon;
  export const Film: LucideIcon;
  export const Filter: LucideIcon;
  export const Flag: LucideIcon;
  export const Folder: LucideIcon;
  export const FolderMinus: LucideIcon;
  export const FolderOpen: LucideIcon;
  export const FolderPlus: LucideIcon;
  export const GitBranch: LucideIcon;
  export const GitCommit: LucideIcon;
  export const GitMerge: LucideIcon;
  export const GitPullRequest: LucideIcon;
  export const Github: LucideIcon;
  export const Globe: LucideIcon;
  export const Grid: LucideIcon;
  export const HardDrive: LucideIcon;
  export const Hash: LucideIcon;
  export const Headphones: LucideIcon;
  export const Heart: LucideIcon;
  export const HelpCircle: LucideIcon;
  export const History: LucideIcon;
  export const Home: LucideIcon;
  export const Image: LucideIcon;
  export const Inbox: LucideIcon;
  export const Info: LucideIcon;
  export const Italic: LucideIcon;
  export const Key: LucideIcon;
  export const Keyboard: LucideIcon;
  export const Layers: LucideIcon;
  export const Layout: LucideIcon;
  export const LayoutDashboard: LucideIcon;
  export const LayoutGrid: LucideIcon;
  export const LifeBuoy: LucideIcon;
  export const Lightbulb: LucideIcon;
  export const LineChart: LucideIcon;
  export const Link: LucideIcon;
  export const Link2: LucideIcon;
  export const List: LucideIcon;
  export const ListOrdered: LucideIcon;
  export const Lock: LucideIcon;
  export const LogIn: LucideIcon;
  export const LogOut: LucideIcon;
  export const Mail: LucideIcon;
  export const Map: LucideIcon;
  export const MapPin: LucideIcon;
  export const Maximize: LucideIcon;
  export const Maximize2: LucideIcon;
  export const Menu: LucideIcon;
  export const MessageCircle: LucideIcon;
  export const MessageSquare: LucideIcon;
  export const Mic: LucideIcon;
  export const MicOff: LucideIcon;
  export const Minimize: LucideIcon;
  export const Minimize2: LucideIcon;
  export const Minus: LucideIcon;
  export const MinusCircle: LucideIcon;
  export const MinusSquare: LucideIcon;
  export const Monitor: LucideIcon;
  export const Moon: LucideIcon;
  export const MoreHorizontal: LucideIcon;
  export const MoreVertical: LucideIcon;
  export const Move: LucideIcon;
  export const Music: LucideIcon;
  export const Navigation: LucideIcon;
  export const Package: LucideIcon;
  export const PanelLeft: LucideIcon;
  export const PanelLeftClose: LucideIcon;
  export const PanelLeftOpen: LucideIcon;
  export const PanelRight: LucideIcon;
  export const PanelRightClose: LucideIcon;
  export const PanelRightOpen: LucideIcon;
  export const Paperclip: LucideIcon;
  export const Pause: LucideIcon;
  export const PauseCircle: LucideIcon;
  export const Percent: LucideIcon;
  export const Phone: LucideIcon;
  export const PhoneCall: LucideIcon;
  export const PhoneForwarded: LucideIcon;
  export const PhoneIncoming: LucideIcon;
  export const PhoneMissed: LucideIcon;
  export const PhoneOff: LucideIcon;
  export const PhoneOutgoing: LucideIcon;
  export const PieChart: LucideIcon;
  export const Play: LucideIcon;
  export const PlayCircle: LucideIcon;
  export const Plus: LucideIcon;
  export const PlusCircle: LucideIcon;
  export const PlusSquare: LucideIcon;
  export const Pocket: LucideIcon;
  export const Power: LucideIcon;
  export const Printer: LucideIcon;
  export const Puzzle: LucideIcon;
  export const Radio: LucideIcon;
  export const Redo: LucideIcon;
  export const RefreshCcw: LucideIcon;
  export const RefreshCw: LucideIcon;
  export const Repeat: LucideIcon;
  export const Rewind: LucideIcon;
  export const RotateCcw: LucideIcon;
  export const RotateCw: LucideIcon;
  export const Rows: LucideIcon;
  export const Rss: LucideIcon;
  export const Save: LucideIcon;
  export const Scissors: LucideIcon;
  export const Search: LucideIcon;
  export const Send: LucideIcon;
  export const Server: LucideIcon;
  export const Settings: LucideIcon;
  export const Share: LucideIcon;
  export const Share2: LucideIcon;
  export const Shield: LucideIcon;
  export const ShieldAlert: LucideIcon;
  export const ShieldCheck: LucideIcon;
  export const ShieldClose: LucideIcon;
  export const ShieldOff: LucideIcon;
  export const ShoppingBag: LucideIcon;
  export const ShoppingCart: LucideIcon;
  export const Shuffle: LucideIcon;
  export const Sidebar: LucideIcon;
  export const SkipBack: LucideIcon;
  export const SkipForward: LucideIcon;
  export const Slack: LucideIcon;
  export const Slash: LucideIcon;
  export const Sliders: LucideIcon;
  export const Smartphone: LucideIcon;
  export const Sparkles: LucideIcon;
  export const Speaker: LucideIcon;
  export const Square: LucideIcon;
  export const Star: LucideIcon;
  export const StopCircle: LucideIcon;
  export const Sun: LucideIcon;
  export const Sunrise: LucideIcon;
  export const Sunset: LucideIcon;
  export const Table: LucideIcon;
  export const Tablet: LucideIcon;
  export const Tag: LucideIcon;
  export const Target: LucideIcon;
  export const Terminal: LucideIcon;
  export const TerminalSquare: LucideIcon;
  export const Thermometer: LucideIcon;
  export const ThumbsDown: LucideIcon;
  export const ThumbsUp: LucideIcon;
  export const ToggleLeft: LucideIcon;
  export const ToggleRight: LucideIcon;
  export const Trash: LucideIcon;
  export const Trash2: LucideIcon;
  export const Trello: LucideIcon;
  export const TrendingDown: LucideIcon;
  export const TrendingUp: LucideIcon;
  export const Triangle: LucideIcon;
  export const Tv: LucideIcon;
  export const Twitch: LucideIcon;
  export const Twitter: LucideIcon;
  export const Type: LucideIcon;
  export const Umbrella: LucideIcon;
  export const Underline: LucideIcon;
  export const Undo: LucideIcon;
  export const Unlock: LucideIcon;
  export const Upload: LucideIcon;
  export const UploadCloud: LucideIcon;
  export const User: LucideIcon;
  export const UserCheck: LucideIcon;
  export const UserMinus: LucideIcon;
  export const UserPlus: LucideIcon;
  export const UserX: LucideIcon;
  export const Users: LucideIcon;
  export const Video: LucideIcon;
  export const VideoOff: LucideIcon;
  export const View: LucideIcon;
  export const Voicemail: LucideIcon;
  export const Volume: LucideIcon;
  export const Volume1: LucideIcon;
  export const Volume2: LucideIcon;
  export const VolumeX: LucideIcon;
  export const Watch: LucideIcon;
  export const Wifi: LucideIcon;
  export const WifiOff: LucideIcon;
  export const Wind: LucideIcon;
  export const Workflow: LucideIcon;
  export const Wrench: LucideIcon;
  export const X: LucideIcon;
  export const XCircle: LucideIcon;
  export const XOctagon: LucideIcon;
  export const XSquare: LucideIcon;
  export const Youtube: LucideIcon;
  export const Zap: LucideIcon;
  export const ZapOff: LucideIcon;
  export const ZoomIn: LucideIcon;
  export const ZoomOut: LucideIcon;

  // Additional modern Lucide React icons used by Gawkyy IDE & System Components
  export const AppWindow: LucideIcon;
  export const Archive: LucideIcon;
  export const ArrowDownCircle: LucideIcon;
  export const ArrowDownFromLine: LucideIcon;
  export const ArrowUpCircle: LucideIcon;
  export const ArrowUpFromLine: LucideIcon;
  export const Blocks: LucideIcon;
  export const BookMarked: LucideIcon;
  export const BoxSelect: LucideIcon;
  export const Braces: LucideIcon;
  export const Brackets: LucideIcon;
  export const Bug: LucideIcon;
  export const Building2: LucideIcon;
  export const CircleDot: LucideIcon;
  export const ClipboardPaste: LucideIcon;
  export const Columns2: LucideIcon;
  export const Contrast: LucideIcon;
  export const DatabaseBackup: LucideIcon;
  export const Eraser: LucideIcon;
  export const FileCode2: LucideIcon;
  export const FileJson: LucideIcon;
  export const FilePenLine: LucideIcon;
  export const FilePlus2: LucideIcon;
  export const FileSearch: LucideIcon;
  export const Flame: LucideIcon;
  export const FolderSync: LucideIcon;
  export const FolderTree: LucideIcon;
  export const GripVertical: LucideIcon;
  export const Hammer: LucideIcon;
  export const HardDriveDownload: LucideIcon;
  export const HardDriveUpload: LucideIcon;
  export const LayoutList: LucideIcon;
  export const LayoutPanelLeft: LucideIcon;
  export const ListFilter: LucideIcon;
  export const ListTree: LucideIcon;
  export const Loader2: LucideIcon;
  export const MessageSquareCode: LucideIcon;
  export const Paintbrush: LucideIcon;
  export const Palette: LucideIcon;
  export const PanelBottom: LucideIcon;
  export const PanelTop: LucideIcon;
  export const Pencil: LucideIcon;
  export const Pin: LucideIcon;
  export const PinOff: LucideIcon;
  export const Pipette: LucideIcon;
  export const Plug: LucideIcon;
  export const PlugZap: LucideIcon;
  export const Redo2: LucideIcon;
  export const Replace: LucideIcon;
  export const SaveAll: LucideIcon;
  export const ScrollText: LucideIcon;
  export const Settings2: LucideIcon;
  export const SlidersHorizontal: LucideIcon;
  export const Sparkle: LucideIcon;
  export const SquareCode: LucideIcon;
  export const SquarePlay: LucideIcon;
  export const SquareTerminal: LucideIcon;
  export const StickyNote: LucideIcon;
  export const SunMoon: LucideIcon;
  export const Table2: LucideIcon;
  export const TableProperties: LucideIcon;
  export const Undo2: LucideIcon;
  export const Unlink2: LucideIcon;
  export const Unplug: LucideIcon;
  export const Wand2: LucideIcon;
  export const WrapText: LucideIcon;

  const icons: { [key: string]: LucideIcon } & Record<string, any>;
  export default icons;
}

declare const LucideIcons: Record<string, any>;

declare global {
  const LucideIcons: Record<string, any>;
}

`;
