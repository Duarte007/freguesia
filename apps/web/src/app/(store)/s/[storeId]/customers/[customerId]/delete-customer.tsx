"use client";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { deleteCustomerAction } from "../../actions";

export function DeleteCustomer({ storeId, customerId, name }: { storeId: string; customerId: string; name: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant="danger"
      disabled={pending}
      onClick={() => {
        if (window.confirm(`Remover ${name} da lista de clientes? O histórico de vendas continua guardado.`))
          start(() => deleteCustomerAction(storeId, customerId));
      }}
    >
      Remover cliente
    </Button>
  );
}
