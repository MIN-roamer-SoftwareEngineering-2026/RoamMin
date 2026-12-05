import { useFieldCopy } from "./copy";
import { Link } from "react-router-dom";
import gallery from "./gallery.json";

export function PhotoCredits() {
  const copy = useFieldCopy();
  return (
    <main className="page-shell fg-credits">
      <Link to="/destinations">{copy("← 推荐地点")}</Link>
      <h1>{copy("摄影与授权")}</h1>
      {gallery.map((p) => (
        <article key={p.image}>
          <img alt="" src={p.image} loading="lazy" />
          <div>
            <h2>{copy(p.name)}</h2>
            <p>{copy(p.caption)}</p>
            <a href={p.source} target="_blank" rel="noreferrer">
              {p.author} {copy("· 原图")}
            </a>{" "}
            <a href={p.licenseUrl} target="_blank" rel="noreferrer">
              {p.license}
            </a>
            <small> {copy("· 页面按比例裁切")}</small>
          </div>
        </article>
      ))}
    </main>
  );
}
