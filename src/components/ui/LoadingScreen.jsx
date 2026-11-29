import { lastBrand } from "../../lib/brand";
import "../../styles/loading-screen.css";

export default function LoadingScreen() {
  const brand = lastBrand();
  return (
    <div className="loading-screen">
      <div className="loading-logo-wrapper">
        <div className="loading-glow" />
        {brand?.logo
          ? <img src={brand.logo} alt={brand.name} className="loading-logo" />
          : <span className="loading-logo loading-logo--generic" role="img" aria-label={brand?.name || "Pelucann"}>🐾</span>}
      </div>
    </div>
  );
}
