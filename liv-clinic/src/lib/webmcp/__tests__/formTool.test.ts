import { describe, expect, it, vi } from 'vitest';
import { answerAgent, attachFormTool, type FormTool } from '../formTool';

class FakeElement {
  attrs: Record<string, string> = {};
  order: string[] = [];
  setAttribute(k: string, v: string) { this.attrs[k] = v; this.order.push(k); }
  removeAttribute(k: string) { delete this.attrs[k]; }
}
function fakeForm(names: string[]) {
  const fields = Object.fromEntries(names.map((n) => [n, new FakeElement()]));
  const form = Object.assign(new FakeElement(), { elements: { namedItem: (n: string) => fields[n] ?? null } });
  return { form, fields, el: form as unknown as HTMLFormElement };
}
const tool: FormTool = { name: 'request-consultation', description: '상담 신청', fields: { name: '이름', phone: '연락처', gone: '없는 칸' } };
const chrome = () => {
  const modelContext = new EventTarget();
  return { win: { document: { modelContext } } as unknown as Window, modelContext };
};

describe('상담 폼의 WebMCP 속성', () => {
  it('지원하지 않는 브라우저에서는 폼을 건드리지 않는다', () => {
    const { form, fields, el } = fakeForm(['name', 'phone']);
    attachFormTool(el, tool, { document: {} } as unknown as Window)();
    expect(form.order).toEqual([]);
    expect(fields.name.order).toEqual([]);
  });

  it('지원하면 폼과 칸에 설명을 붙이고, 칸 설명이 끝난 뒤에 도구 이름을 붙인다', () => {
    const { form, fields, el } = fakeForm(['name', 'phone']);
    attachFormTool(el, tool, chrome().win);
    expect(form.attrs).toEqual({ toolname: 'request-consultation', tooldescription: '상담 신청' });
    expect(form.order.at(-1)).toBe('toolname');
    expect(fields.phone.attrs).toEqual({ toolparamdescription: '연락처' });
  });

  it('자동 제출은 켜지 않는다 — 동의와 제출은 사람이 한다', () => {
    const { form, el } = fakeForm(['name']);
    attachFormTool(el, tool, chrome().win);
    expect(form.attrs).not.toHaveProperty('toolautosubmit');
  });

  it('폼이 사라지면 속성과 알림을 걷는다', () => {
    const { form, fields, el } = fakeForm(['name']);
    const { win, modelContext } = chrome();
    const onFilled = vi.fn();
    attachFormTool(el, { ...tool, onFilled }, win)();
    modelContext.dispatchEvent(Object.assign(new Event('toolactivated'), { toolName: tool.name }));
    expect(form.attrs).toEqual({});
    expect(fields.name.attrs).toEqual({});
    expect(onFilled).not.toHaveBeenCalled();
  });

  it('에이전트가 이 폼을 채웠을 때만 알려 준다', () => {
    const { el } = fakeForm(['name']);
    const { win, modelContext } = chrome();
    const onFilled = vi.fn();
    attachFormTool(el, { ...tool, onFilled }, win);
    modelContext.dispatchEvent(Object.assign(new Event('toolactivated'), { toolName: 'other' }));
    expect(onFilled).not.toHaveBeenCalled();
    modelContext.dispatchEvent(Object.assign(new Event('toolactivated'), { toolName: tool.name }));
    expect(onFilled).toHaveBeenCalledTimes(1);
  });
});

describe('에이전트에게 돌려주는 답', () => {
  it('에이전트가 채운 제출에만 답한다', async () => {
    const respondWith = vi.fn();
    await answerAgent({ agentInvoked: false, respondWith } as unknown as Event)('접수됨');
    await answerAgent({} as Event)('접수됨');
    expect(respondWith).not.toHaveBeenCalled();

    const reply = answerAgent({ agentInvoked: true, respondWith } as unknown as Event);
    expect(respondWith).toHaveBeenCalledTimes(1);
    void reply('접수됨');
    await expect(respondWith.mock.calls[0][0]).resolves.toBe('접수됨');
  });

  // 크롬은 폼이 비워지거나 사라지면 아직 답을 못 받은 호출을 「취소」로 알린다(크롬 159 에서 확인).
  // 접수된 신청이 취소로 전해지면 에이전트가 같은 신청을 다시 할 수 있다.
  it('답이 브라우저에 닿은 뒤에 끝난다 — 그다음에 폼을 비워도 취소되지 않는다', async () => {
    const order: string[] = [];
    // 브라우저는 답을 받고 나서 다음 차례(task)에 호출을 끝낸다
    const respondWith = (answer: Promise<unknown>) => void answer.then(() => setImmediate(() => order.push('브라우저가 받음')));
    await answerAgent({ agentInvoked: true, respondWith } as unknown as Event)('접수됨');
    order.push('폼을 비움');
    expect(order).toEqual(['브라우저가 받음', '폼을 비움']);
  });
});
