/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || "",
  images: { unoptimized: true },
  // <Logo> loads from here; the build scripts copy the set into public/logos (docs/LOGOS.md).
  env: { NEXT_PUBLIC_SEMI_LOGOS: `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/logos` },
  // /components/button/ → components/button/index.html: nested routes that GitHub Pages serves as is.
  trailingSlash: true,
};

export default nextConfig;
