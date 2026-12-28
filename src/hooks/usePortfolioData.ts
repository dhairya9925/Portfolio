import { useQuery } from "@tanstack/react-query";
import { fetchPortfolioData } from "@/lib/strapi";

export const usePortfolioData = () => {
  return useQuery({
    queryKey: ["portfolioData"],
    queryFn: () => fetchPortfolioData(),
  });
};
