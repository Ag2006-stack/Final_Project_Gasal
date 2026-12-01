export function ProductGridSkeleton({ count = 4 }) {
  return (
    <div className="product-grid" aria-hidden="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="product-card">
          <div className="product-img-wrap skeleton-box skeleton-img" />
          <div className="product-card-body">
            <div className="skeleton-box skeleton-line" />
            <div className="skeleton-box skeleton-line short" />
            <div className="skeleton-box skeleton-line short" />
            <div className="skeleton-box" style={{ height: '44px', marginTop: 'auto' }} />
          </div>
        </div>
      ))}
    </div>
  );
}