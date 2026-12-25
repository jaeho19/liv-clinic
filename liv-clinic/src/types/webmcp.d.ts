/**
 * WebMCP(브라우저 안의 AI 에이전트가 페이지의 폼을 쓰게 하는 초안)에서 쓰는 것만 적는다.
 * 크롬은 document.modelContext, W3C 초안은 window.toolManager 를 쓴다. 이름이 바뀔 수 있어 모두 있을 수도 없을 수도 있다고 본다.
 */
export {};

declare global {
  interface Document {
    modelContext?: EventTarget;
  }
  interface Window {
    toolManager?: EventTarget;
  }
  interface SubmitEvent {
    /** 에이전트가 채운 폼을 제출했는지 */
    readonly agentInvoked?: boolean;
    /** 에이전트에게 돌려줄 결과. preventDefault() 뒤에 불러야 한다 */
    respondWith?(response: Promise<unknown>): void;
  }
}
