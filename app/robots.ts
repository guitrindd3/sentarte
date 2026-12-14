import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/nav";

export default function robots(): MetadataRoute.Robots {
  return {
    // as 3 leituras públicas que as páginas de produto pedem ficam liberadas: sem elas o teste do Google
    // acusava "não foi possível carregar" (pagamento, pedidos e o resto do /api/ continuam fechados)
    rules: { userAgent: "*", allow: ["/", "/api/colecoes", "/api/cupom", "/api/vagas"], disallow: ["/admin", "/api/", "/pedido", "/acompanhar/", "/retomar/", "/sair-da-lista", "/p/"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
