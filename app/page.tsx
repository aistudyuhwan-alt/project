import Link from "next/link";
import Catalog from "./cases/gallery";
import { Icon } from "./ui";

export default function Home() {
  return <main>
    <section className="hero">
      <div className="wrap">
        <small>AI DETECTIVE GAME</small>
        <h1>모든 사건에는<br/><em>흔적이 남는다.</em></h1>
        <p>현장을 조사하고 용의자를 심문하세요.<br/>흩어진 증거를 연결해 사건의 진실을 밝혀내세요.</p>
        <div className="actions">
          <Link className="btn" href="/cases">사건 둘러보기 <Icon name="arrow"/></Link>
          <a className="btn secondary" href="#guide"><Icon name="note"/>수사 가이드</a>
        </div>
      </div>
    </section>
    <div className="wrap home">
      <div className="sectionTitle"><h2><Icon name="file" size={25}/>추천 사건</h2><Link href="/cases">전체 보기 <Icon name="arrow" size={16}/></Link></div>
      <Catalog featured/>
      <section id="guide"><h2><Icon name="note" size={24}/>수사 가이드</h2>
        <div className="guide">{[
          ["현장 조사","장소를 선택하고 의심스러운 물건을 살펴 증거를 수집하세요."],
          ["용의자 심문","증거와 진술을 대조하며 용의자의 알리바이를 검토하세요."],
          ["최종 추리","노트에 정리한 추리를 바탕으로 범인, 동기, 수법과 핵심 증거를 지목하세요."]
        ].map(([title,text],i)=><article key={title} className="panel"><small>0{i+1}</small><h3>{title}</h3><p>{text}</p></article>)}</div>
        <p>로그인 후 사건 목록에서 수사를 시작하세요. 용의자에게 직접 질문하거나 수집한 증거를 제시해 진술을 확인하세요.</p>
      </section>
    </div>
  </main>
}
