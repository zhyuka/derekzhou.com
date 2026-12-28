declare function CJS_REQUIRE(name: string): any;
declare var CJS_MODULE: any;
interface Navigator { deviceMemory?: number; gpu?: unknown }
interface PerformanceEntry { domInteractive?: number; domContentLoadedEventStart?: number; loadEventStart?: number; url?: string }
interface EventListenerOptions { passive?: boolean }
interface WorldApi { realm(def: object): void; kit: KitApi; air: AirApi; events: EventsApi; dest(): { x: number, z: number, d: number, bearing: number, seed: number, kind: 'isle' | 'rock' }; first(V: any): { x: number, z: number, kind: 'isle' | 'rock', side: number, s: number, seed: number } | null; birds: BirdsHook; sky(): SkyFeed | null;
  stamp(name: string): void; forms?: any }
type XZ = { x: number; z: number };
interface AirWx { mist: number; moist: number; oro: number; ridge: number; oroU: number; N: number; vis: number; dust: number }
interface AirHeard extends XZ { gust: number; sigma: number; phase: number; carry: number; y: number }
interface AirMoon { d: V3; w: number; az: number; el: number; up: boolean }
interface SkySphere { M: Float32Array; pole: V3; ecl: V3; galPole: V3; galCentre: V3; sun: V3; lat: number; lst: number; sunDec: number }
interface AirApi {
  draw(R: Stream, V: any): number[];
  windAt(x: number, z: number, y: number, t: number | undefined, V: any): XZ;
  heard(x: number, z: number, y: number, t?: number, V?: any): AirHeard;
  wx(t: number | undefined, V: any): AirWx;
  MIST(): { [sky: string]: number };
  share(y: number, t: number): number; carried(y: number, t: number): number; clock(t: number): number[];
  BYSKY(): { [sky: string]: number[] }; day(x: number, z: number, y: number, V: any): XZ;
  gustAt(x: number, z: number, y: number, t: number | undefined, V: any): number;
  gustPhase(x: number, z: number, y: number, t?: number, V?: any): number; gustSigma(y: number, V: any, t?: number): number;
  u10(V?: any): number; vec3(V: any, y: number, lift: number, k?: number): V3; upwind(V: any): number;
  H: { veils: number; birds: number; clouds: number; deck: number };
  KEY_EL: number[]; KEY_AZ: number; keyAt(V: any): V3; skySun(V: any, el: number | null): V3;
  moonAt(t: number): object; moonDir(): AirMoon;
  skyFrame(tS: number, V?: any): number[]; skySphere(tS: number, V?: any): SkySphere;
  weather(t: number): number[];
  SKY_RATE: number; APART: { [reader: string]: string };
}
interface EventsApi {
  near(x: number, z: number, r: number): { tier: number; kind: string; x: number; z: number; id: string; d: number }[];
  poolDepth(s: any, mist: number): number;
  POOL: { r: number[]; catch: number; top: number }; REACH: number; TIERS: { name: string; D: number; kinds: string[] }[];
}
interface SkyFeed { t: number; seq: { id: string; at: number; hold: number; move: number; far: boolean }[]; wc: number; still: boolean; seed: number }
interface Window { WORLD: WorldApi; SCORE: ScoreApi; FACETFORM: FacetForm; FACETPOSE: FacetPoseFn; WINGMODEL: WingModelFn; WINGMODEL_DATA: WingModelData;
  LABBIRD: LabBirdFn; BIRDWING: BirdWingFn }
interface BirdsHook { (factory: Function): void; feed?(o: BirdsFeed): BirdsFeed }
interface BirdsFeed { f: Float32Array; w: Float32Array; n: number; m: number; kinds?: string[] }
interface FacetForm { kinds: { [kind: string]: { p16: number[]; chain: number[]; [k: string]: any } }; [k: string]: any }
interface WingModelData { kinds: { [kind: string]: any }; [k: string]: any }
type FacetPoseFn = (form: FacetForm) => any;
type WingModelFn = (model: WingModelData, P: any) => any;
type LabBirdFn = (form: FacetForm, facetpose: FacetPoseFn, wingmodel: WingModelFn, model: WingModelData) => any;
type BirdWingFn = (lb: any, model: WingModelData) => any;
declare var FACETFORM: FacetForm, FACETPOSE: FacetPoseFn, WINGMODEL: WingModelFn, WINGMODEL_DATA: WingModelData, LABBIRD: LabBirdFn, BIRDWING: BirdWingFn;
interface ScoreApi { cuts: number[]; play(ctx: AudioContext, out: AudioNode, buffer: AudioBuffer | null, sliced?: boolean): any }
interface Navigator { audioSession?: { type: string } }
interface RT { w: number; h: number; f: WebGLFramebuffer; t?: WebGLTexture; d?: WebGLTexture; twin?: boolean }
interface MSRT { w: number; h: number; n: number; f: WebGLFramebuffer; c: WebGLRenderbuffer; d: WebGLRenderbuffer }
interface Targets { W: number; H: number; scene: RT; lind: RT; cloud: RT; bd: RT[]; bu: RT[]; ms: MSRT | null; sceneH: RT | null;
  ch: RT[]; hz: WebGLTexture; sb: RT; win: RT; held?: boolean }
interface Ext { cbf: EXT_color_buffer_float | null; cbh: EXT_color_buffer_half_float | null; par: KHR_parallel_shader_compile | null;
  parAll: KHR_parallel_shader_compile | null; parWK: KHR_parallel_shader_compile | null; renderer: string; issueAll: boolean; wkMac: boolean; hp: boolean }
interface BirdsModule { step(dt: number): void; draw(): void; visit(k: number): void; lost(): void; boot?(): void; prepare?(): boolean;
  after?(seed: number): void; ahead?(): void }
type V3 = number[];
interface Stream { f(): number; r(a: number, b: number): number; i(n: number): number; pick<T>(a: T[]): T; n(): number; sign(): number; seed(): number }
interface KitApi {
  box(B: any, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, bev?: number, col?: any): any;
  prism(B: any, poly: number[][], y0: number, tops: any, topScale?: any, dx?: number, dz?: number, col?: any, noBottom?: boolean): any;
  lathe(B: any, prof: number[][], seg: number, flat?: any, col?: any, phase?: number): any;
  rock(B: any, rng: Stream, r: number, flatten?: number, col?: any): any;
  cumulus(PF: any, rng: Stream, x: number, y0: number, z: number, W: number, H: number, o?: object): any;
  range(PF: any, rng: Stream, x0: number, y0: number, z0: number, dir: number, len: number, W: number, H: number, o?: object): any;
  lens(PF: any, rng: Stream, x: number, y0: number, z: number, dir: number, len: number, W: number, T: number, n: number, o?: object): any;
  wall(PF: any, rng: Stream, x0: number, y0: number, z0: number, dir: number, len: number, thick: number, H: number, o?: object): any;
  lch(L: number, C: number, h: number, k?: number): V3; norm(a: V3): V3; cross(a: V3, b: V3): V3; sub(a: V3, b: V3): V3;
  mul(a: V3, s: number): V3; smooth(a: number, b: number, x: number): number;
  RNG(seed: number): Stream; cellHash(ix: number, iz: number, salt: number): number; ihash(x: number): number; hfl(h: number): number;
  hk(h: number, k: number): number;
}
