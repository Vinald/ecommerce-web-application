// Lighthouse budget for the browser-test stack (make e2e / CI). Reports stay on disk
// (lighthouse-report/); nothing is uploaded.
//
// That stack serves photos at full size (NEXT_PUBLIC_IMAGES_UNOPTIMIZED: the image
// optimizer inside Docker can't reach localhost media), so page weight and LCP here
// are worse than on a real server, where photos are resized. The limits below sit just
// above today's numbers in this setup, so they catch regressions rather than grade
// the live site. Accessibility, SEO and best practices are graded for real.
module.exports = {
  ci: {
    collect: {
      url: [
        "http://localhost:8090/",
        "http://localhost:8090/shop",
        "http://localhost:8090/products/vinyl-dumbbells-set",
      ],
      numberOfRuns: 3,
      settings: { chromeFlags: "--no-sandbox --headless=new" },
    },
    assert: {
      assertions: {
        "categories:accessibility": ["error", { minScore: 0.95 }],
        "categories:seo": ["error", { minScore: 0.95 }],
        "categories:best-practices": ["error", { minScore: 0.95 }],
        "categories:performance": ["warn", { minScore: 0.8 }],
        "largest-contentful-paint": ["error", { maxNumericValue: 6500 }],
        "cumulative-layout-shift": ["error", { maxNumericValue: 0.1 }],
        "total-blocking-time": ["error", { maxNumericValue: 600 }],
        // JavaScript is the same as production, so this one is a real budget.
        "resource-summary:script:size": ["error", { maxNumericValue: 450000 }],
        "resource-summary:total:size": ["error", { maxNumericValue: 3000000 }],
      },
    },
    upload: { target: "filesystem", outputDir: "./lighthouse-report" },
  },
};
