import "./loading.styles.css";
// Shown while the blog list loads: the cream stripe and grey cards in its layout.
export default function BlogsLoading() {
  return (
    <div className="bj-load" aria-busy="true" aria-label="Loading posts">
      <div className="bj-load-top">
        <i style={{ width: 120, height: 16 }} />
        <i style={{ width: "min(420px, 70%)", height: 52, marginTop: 34 }} />
        <i style={{ width: "min(560px, 90%)", height: 20, marginTop: 18 }} />
      </div>
      <div className="bj-load-grid">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i}>
            <i style={{ aspectRatio: "16 / 9", borderRadius: 18 }} />
            <i style={{ height: 22, marginTop: 16 }} />
            <i style={{ height: 22, width: "65%", marginTop: 8 }} />
          </div>
        ))}
      </div>
    </div>
  );
}
