/**
 * 폼을 WebMCP 도구로 알린다(실험). 지원하는 브라우저에서만 속성을 붙이므로 다른 브라우저의 화면과 HTML 은 그대로다.
 *
 * 선언형 속성(toolname · tooldescription · toolparamdescription)만 쓴다. 에이전트는 칸을 채우기만 하고,
 * toolautosubmit 을 붙이지 않으므로 제출 단추는 사람이 누른다.
 * https://developer.chrome.com/docs/ai/webmcp/declarative-api
 */
export interface FormTool {
  name: string;
  description: string;
  /** 칸 이름(name) → 에이전트에게 보여 줄 설명 */
  fields: Record<string, string>;
  /** 에이전트가 칸을 채운 직후 */
  onFilled?: () => void;
}

const contextOf = (win: Window): EventTarget | undefined => win.document.modelContext ?? win.toolManager;

/** 폼에 도구 설명을 붙이고, 떼는 함수를 돌려준다(React ref 의 정리 함수로 쓴다). */
export function attachFormTool(form: HTMLFormElement, tool: FormTool, win: Window = window): () => void {
  const context = contextOf(win);
  if (!context) return () => {};

  const described = Object.entries(tool.fields).flatMap(([name, description]) => {
    const field = form.elements.namedItem(name);
    if (!field || !('setAttribute' in field)) return [];
    field.setAttribute('toolparamdescription', description);
    return [field];
  });
  form.setAttribute('tooldescription', tool.description);
  // 이름을 붙이는 순간 도구가 등록된다 — 설명을 모두 붙인 뒤에 마지막으로 붙인다
  form.setAttribute('toolname', tool.name);

  const onActivated = (event: Event) => {
    if ((event as Event & { toolName?: string }).toolName === tool.name) tool.onFilled?.();
  };
  context.addEventListener('toolactivated', onActivated);

  return () => {
    context.removeEventListener('toolactivated', onActivated);
    form.removeAttribute('toolname');
    form.removeAttribute('tooldescription');
    for (const field of described) field.removeAttribute('toolparamdescription');
  };
}

/** 답이 브라우저에 닿기를 기다리는 시간(ms) */
const DELIVERY_MS = 50;

/**
 * 에이전트가 채운 폼의 제출에 답할 함수를 돌려준다. preventDefault() 바로 다음에 부른다.
 * 사람이 직접 쓴 제출이면 아무 일도 하지 않는 함수다.
 *
 * 폼을 비우거나 화면에서 없애기 전에 await 할 것 — 크롬은 그 순간 답을 못 받은 호출을 「취소」로 알리고,
 * 그러면 에이전트가 이미 접수된 신청을 다시 할 수 있다.
 */
export function answerAgent(event: Event): (result: string) => Promise<void> {
  const submit = event as SubmitEvent;
  if (!submit.agentInvoked || !submit.respondWith) return async () => {};
  let settle: (result: string) => void = () => {};
  submit.respondWith(new Promise<string>((resolve) => { settle = resolve; }));
  return (result) => {
    settle(result);
    return new Promise((resolve) => setTimeout(resolve, DELIVERY_MS));
  };
}
