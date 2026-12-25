/** 장비 사진이 없을 때 그 자리에 두는 글. 레이저 파장을 크게 적는다(예: 532nm · 1064nm). */
export default function WavelengthPanel({ nanometers, className = '' }: { nanometers: readonly number[]; className?: string }) {
  return (
    <div className={`device-stage-plain flex flex-col items-center justify-center gap-4 text-secondary ${className}`} dir="ltr">
      {nanometers.map((nm, index) => (
        <p key={nm} className={`font-serif text-6xl leading-none lining-nums ${index > 0 ? 'border-t border-secondary/20 pt-4' : ''}`}>
          {nm}
          <span className="ms-1 text-2xl text-primary-ink">nm</span>
        </p>
      ))}
    </div>
  );
}
