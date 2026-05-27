declare module "page-flip" {
  export type FlipCorner = "top" | "bottom";
  export type PageFlipEventData =
    | boolean
    | number
    | object
    | string
    | null;

  export type PageFlipEvent = {
    data: PageFlipEventData;
    object: PageFlip;
  };

  export type FlipSetting = {
    autoSize: boolean;
    clickEventForward: boolean;
    disableFlipByClick: boolean;
    drawShadow: boolean;
    flippingTime: number;
    height: number;
    maxHeight: number;
    maxShadowOpacity: number;
    maxWidth: number;
    minHeight: number;
    minWidth: number;
    mobileScrollSupport: boolean;
    showCover: boolean;
    showPageCorners: boolean;
    size: "fixed" | "stretch";
    startPage: number;
    startZIndex: number;
    swipeDistance: number;
    useMouseEvents: boolean;
    usePortrait: boolean;
    width: number;
  };

  export class PageFlip {
    constructor(inBlock: HTMLElement, setting: Partial<FlipSetting>);
    clear(): void;
    destroy(): void;
    flipNext(corner?: FlipCorner): void;
    flipPrev(corner?: FlipCorner): void;
    getCurrentPageIndex(): number;
    getFlipController(): unknown;
    getPageCount(): number;
    getUI(): unknown;
    loadFromHTML(items: HTMLElement[] | NodeListOf<HTMLElement>): void;
    off(eventName: string): void;
    on(eventName: string, callback: (event: PageFlipEvent) => void): this;
    turnToPage(pageIndex: number): void;
    update(): void;
    updateFromHtml(items: HTMLElement[] | NodeListOf<HTMLElement>): void;
  }
}
