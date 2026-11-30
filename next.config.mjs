const development = process.env.NODE_ENV === "development";
export default {
  ...(development ? { rewrites: async () => [{source:"/api/:path*",destination:"http://127.0.0.1:4173/api/:path*"}] } : {output:"export"}),
  experimental: { optimizePackageImports: ["@mantine/core","@tabler/icons-react"] },
};
