import "../loading.styles.css";
// Shown while a blog post loads.
export default function BlogPostLoading() {
  return (
    <div className="bj-load" aria-busy="true" aria-label="Loading post">
      <div className="bj-load-top">
        <i style={{ width: 160, height: 16 }} />
        <i style={{ width: "min(700px, 95%)", height: 40, marginTop: 34 }} />
        <i style={{ width: "min(480px, 70%)", height: 40, marginTop: 10 }} />
        <i style={{ width: "min(560px, 90%)", height: 20, marginTop: 20 }} />
      </div>
      <div className="bj-load-text">
        {Array.from({ length: 9 }, (_, i) => (
          <i key={i} style={{ height: 18, width: i % 3 === 2 ? "70%" : "100%", marginTop: 13 }} />
        ))}
      </div>
    </div>
  );
}
