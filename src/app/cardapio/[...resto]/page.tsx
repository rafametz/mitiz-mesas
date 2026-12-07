import { redirect } from "next/navigation";

// Endereço inventado dentro do cardápio volta para o cardápio, em vez de cair
// na página 404 do sistema (que tem link para as telas da equipe).
export default function CardapioRotaDesconhecida() {
  redirect("/cardapio");
}
