/**
 * 이벤트를 저장하거나 지운 뒤 공개 이벤트 페이지를 새로 만들게 한다(관리자 브라우저에서 부른다).
 * 실패해도 저장은 이미 끝났고 페이지는 60초 뒤 방문부터 새로 만들어지므로 화면에는 알리지 않는다.
 */
export async function refreshPublicEventPages(fetchImpl: typeof fetch = fetch): Promise<void> {
  try {
    const res = await fetchImpl('/api/admin/events/revalidate', { method: 'POST' });
    if (!res.ok) console.warn('이벤트 페이지 새로 고침 실패:', res.status);
  } catch (error) {
    console.warn('이벤트 페이지 새로 고침 실패:', error);
  }
}
