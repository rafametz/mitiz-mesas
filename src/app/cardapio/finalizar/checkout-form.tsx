"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ShoppingBag, Trash2 } from "lucide-react";
import type { StoreInfo } from "@/application/menu/get-store-settings";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { IconButton } from "@/components/ui/icon-button";
import { inputBaseClass } from "@/components/ui/input";
import { orderTotal, priceCart } from "@/domain/menu/cart";
import { cepDigits, maskCep, parseViaCep } from "@/domain/menu/cep";
import { isCash, maskPhone, type Address } from "@/domain/menu/checkout";
import type { MenuCategory } from "@/domain/menu/public-menu";
import { formatBRL, toDecimal } from "@/lib/money";
import { QuantityControl } from "../quantity-control";
import { useCart } from "../use-cart";
import { sendOnlineOrder } from "./actions";

const CUSTOMER_KEY = "mitiz-cliente";
const EMPTY_ADDRESS: Address = {
  street: "",
  streetNumber: "",
  complement: "",
  neighborhood: "",
  reference: "",
};

type CepStatus = "idle" | "loading" | "found" | "notFound" | "error";

type Saved = { name: string; phone: string; email: string; address: Address | null };

function readSaved(): Saved | null {
  try {
    return JSON.parse(localStorage.getItem(CUSTOMER_KEY) ?? "null") as Saved | null;
  } catch {
    return null;
  }
}

// "50", "50,00" e "R$ 50,00" viram "50.00"; vazio continua vazio.
function parseMoney(value: string): string {
  return value.replace(/[^\d,.]/g, "").replace(",", ".");
}

function Field({
  label,
  optional,
  ...props
}: React.ComponentProps<"input"> & { label: string; optional?: boolean }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-ink">
        {label}
        {optional && <span className="font-normal text-muted"> (opcional)</span>}
      </span>
      <input required={!optional} className={`${inputBaseClass} w-full`} {...props} />
    </label>
  );
}

function Choice({
  name,
  checked,
  onChange,
  children,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  children: React.ReactNode;
}) {
  return (
    <label
      className={`flex min-h-11 flex-1 cursor-pointer items-center gap-2 rounded-control-sm border px-3 py-2 text-sm font-semibold text-ink ${
        checked ? "border-wine bg-wine/5" : "border-line bg-surface"
      }`}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onChange}
        className="h-4 w-4 accent-wine"
      />
      <span>{children}</span>
    </label>
  );
}

export function CheckoutForm({
  categories,
  store,
}: {
  categories: MenuCategory[];
  store: StoreInfo;
}) {
  const router = useRouter();
  const cart = useCart();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const idempotencyKey = useRef<string>("");
  const honeypot = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [fulfillment, setFulfillment] = useState<"DELIVERY" | "PICKUP">(
    store.deliveryEnabled ? "DELIVERY" : "PICKUP",
  );
  const [savedAddress, setSavedAddress] = useState<Address | null>(null);
  const [useSavedAddress, setUseSavedAddress] = useState(false);
  const [address, setAddress] = useState<Address>(EMPTY_ADDRESS);
  const [cep, setCep] = useState("");
  const [cepStatus, setCepStatus] = useState<CepStatus>("idle");
  const streetNumberRef = useRef<HTMLInputElement>(null);
  const [paymentMethodId, setPaymentMethodId] = useState("");
  const [changeFor, setChangeFor] = useState("");
  const [notes, setNotes] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const saved = readSaved();
    if (!saved) return;
    setName(saved.name ?? "");
    setPhone(maskPhone(saved.phone ?? ""));
    setEmail(saved.email ?? "");
    if (saved.address) {
      setSavedAddress(saved.address);
      setUseSavedAddress(true);
    }
  }, []);

  // Ao completar os 8 dígitos do CEP, busca e preenche rua e bairro. O
  // cliente continua podendo editar tudo; falha na busca nunca bloqueia.
  useEffect(() => {
    const digits = cepDigits(cep);
    if (digits.length < 8) {
      setCepStatus("idle");
      return;
    }
    let cancelled = false;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    setCepStatus("loading");
    fetch(`https://viacep.com.br/ws/${digits}/json/`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("viacep");
        return response.json() as Promise<unknown>;
      })
      .then((data) => {
        if (cancelled) return;
        const found = parseViaCep(data);
        if (!found) return setCepStatus("notFound");
        setAddress((current) => ({
          ...current,
          street: found.street || current.street,
          neighborhood: found.neighborhood || current.neighborhood,
        }));
        setCepStatus("found");
        streetNumberRef.current?.focus();
      })
      .catch(() => {
        if (!cancelled) setCepStatus("error");
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      cancelled = true;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [cep]);

  const priced = priceCart(categories, cart.lines);
  const deliveryFee = fulfillment === "DELIVERY" ? store.deliveryFee : "0.00";
  const total = orderTotal(priced.subtotal, deliveryFee);
  const belowMinimum = toDecimal(priced.subtotal).lessThan(store.minOrderAmount);
  const method = store.paymentMethods.find((m) => m.id === paymentMethodId);
  const deliveryAddress = useSavedAddress && savedAddress ? savedAddress : address;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!paymentMethodId) return setError("Escolha a forma de pagamento.");
    setError(null);
    // A mesma chave vale para todas as tentativas deste pedido.
    idempotencyKey.current ||= crypto.randomUUID();

    startTransition(async () => {
      try {
        const result = await sendOnlineOrder(
          {
            idempotencyKey: idempotencyKey.current,
            customerName: name,
            customerPhone: phone,
            customerEmail: email.trim(),
            fulfillment,
            address: fulfillment === "DELIVERY" ? deliveryAddress : null,
            paymentMethodId,
            changeFor: method && isCash(method.name) ? parseMoney(changeFor) : "",
            notes,
            expectedTotal: total,
            items: cart.lines,
          },
          honeypot.current?.value ?? "",
        );
        if ("error" in result) return setError(result.error);

        try {
          localStorage.setItem(
            CUSTOMER_KEY,
            JSON.stringify({
              name,
              phone,
              email,
              // Endereço "principal" é o primeiro salvo; um endereço de
              // outro dia não o substitui.
              address: savedAddress ?? (fulfillment === "DELIVERY" ? address : null),
            } satisfies Saved),
          );
        } catch {
          // Sem armazenamento: só não lembra dos dados na próxima vez.
        }
        setSent(true);
        cart.clear();
        router.push(`/cardapio/pedido/${result.trackingToken}?enviar=1`);
      } catch {
        setError("Sem conexão. Seu pedido continua na sacola, tente de novo.");
      }
    });
  }

  if (!cart.ready || sent) {
    return (
      <main className="mx-auto max-w-xl px-4 py-8" role="status">
        <p className="text-center text-muted">
          {sent ? "Pedido registrado. Abrindo..." : "Carregando sua sacola..."}
        </p>
      </main>
    );
  }

  if (cart.lines.length === 0 || !store.acceptingOrders) {
    return (
      <main className="mx-auto max-w-xl px-4 py-8">
        <EmptyState
          icon={ShoppingBag}
          title={
            store.acceptingOrders
              ? "Sua sacola está vazia."
              : "No momento não estamos recebendo pedidos pelo site."
          }
          action={<Button href="/cardapio">Ver o cardápio</Button>}
        />
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-6">
      <Link
        href="/cardapio"
        className="flex h-11 items-center gap-1 self-start text-sm font-semibold text-wine"
      >
        <ArrowLeft className="h-4 w-4" /> Adicionar mais itens
      </Link>
      <h1 className="text-2xl font-semibold text-ink">Finalizar pedido</h1>

      <form onSubmit={submit} className="flex flex-col gap-4">
        <Card>
          <h2 className="mb-2 font-semibold text-ink">Sua sacola</h2>
          <ul className="divide-y divide-line">
            {cart.lines.map((line, index) => {
              const problem = priced.problems.find((p) => p.index === index);
              const item = priceCart(categories, [line]).lines[0];
              return (
                <li key={index} className="flex flex-col gap-2 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">
                        {item?.product.name ?? "Item indisponível"}
                      </p>
                      {item?.modifiers.map((m) => (
                        <p key={m.id} className="text-sm text-muted">
                          + {m.name}
                        </p>
                      ))}
                      {line.notes && <p className="text-sm text-muted">Obs: {line.notes}</p>}
                      {problem && (
                        <p role="alert" className="text-sm font-medium text-wine">
                          {problem.message} Remova para continuar.
                        </p>
                      )}
                    </div>
                    {item && (
                      <span className="tabular shrink-0 font-semibold text-ink">
                        {formatBRL(item.total)}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between">
                    <QuantityControl
                      value={line.quantity}
                      onChange={(next) => cart.setQuantity(index, next)}
                      label={item?.product.name ?? "item"}
                    />
                    <IconButton
                      label={`Remover ${item?.product.name ?? "item"}`}
                      icon={Trash2}
                      onClick={() => cart.remove(index)}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card className="flex flex-col gap-3">
          <h2 className="font-semibold text-ink">Seus dados</h2>
          <Field
            label="Nome completo"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            maxLength={80}
          />
          <Field
            label="Telefone com DDD"
            value={phone}
            onChange={(e) => setPhone(maskPhone(e.target.value))}
            type="tel"
            autoComplete="tel"
            maxLength={30}
          />
          <Field
            label="E-mail"
            optional
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            type="email"
            autoComplete="email"
            maxLength={120}
          />
        </Card>

        <Card className="flex flex-col gap-3">
          <h2 className="font-semibold text-ink">Como você quer receber?</h2>
          <div className="flex gap-2">
            {store.deliveryEnabled && (
              <Choice
                name="fulfillment"
                checked={fulfillment === "DELIVERY"}
                onChange={() => setFulfillment("DELIVERY")}
              >
                Entrega · {formatBRL(store.deliveryFee)}
              </Choice>
            )}
            <Choice
              name="fulfillment"
              checked={fulfillment === "PICKUP"}
              onChange={() => setFulfillment("PICKUP")}
            >
              Retirar na loja
            </Choice>
          </div>

          {fulfillment === "DELIVERY" && savedAddress && (
            <div className="flex flex-col gap-2">
              <Choice
                name="address"
                checked={useSavedAddress}
                onChange={() => setUseSavedAddress(true)}
              >
                {savedAddress.street}, {savedAddress.streetNumber} · {savedAddress.neighborhood}
              </Choice>
              <Choice
                name="address"
                checked={!useSavedAddress}
                onChange={() => setUseSavedAddress(false)}
              >
                Entregar em outro endereço
              </Choice>
            </div>
          )}

          {fulfillment === "DELIVERY" && !(useSavedAddress && savedAddress) && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Field
                  label="CEP"
                  optional
                  value={cep}
                  onChange={(e) => setCep(maskCep(e.target.value))}
                  inputMode="numeric"
                  autoComplete="postal-code"
                  placeholder="00000-000"
                  maxLength={9}
                />
                <p
                  role="status"
                  className={`min-h-5 text-sm ${cepStatus === "found" ? "text-free-dark" : "text-muted"}`}
                >
                  {cepStatus === "loading" && "Buscando endereço..."}
                  {cepStatus === "found" && "Endereço encontrado. Informe o número."}
                  {cepStatus === "notFound" &&
                    "CEP não encontrado. Confira o número ou preencha o endereço abaixo."}
                  {cepStatus === "error" &&
                    "Não foi possível buscar o CEP agora. Preencha o endereço abaixo."}
                </p>
              </div>
              {(
                [
                  ["street", "Rua", 120, false],
                  ["streetNumber", "Número", 20, false],
                  ["complement", "Complemento", 80, true],
                  ["neighborhood", "Bairro", 80, false],
                  ["reference", "Ponto de referência", 120, true],
                ] as const
              ).map(([key, label, maxLength, optional]) => (
                <Field
                  key={key}
                  ref={key === "streetNumber" ? streetNumberRef : undefined}
                  label={label}
                  optional={optional}
                  maxLength={maxLength}
                  value={address[key]}
                  onChange={(e) => setAddress((a) => ({ ...a, [key]: e.target.value }))}
                />
              ))}
            </div>
          )}
        </Card>

        <Card className="flex flex-col gap-3">
          <h2 className="font-semibold text-ink">Pagamento</h2>
          <p className="text-sm text-muted">
            Você paga na entrega ou na retirada. Nada é cobrado por aqui.
          </p>
          <div className="grid grid-cols-2 gap-2">
            {store.paymentMethods.map((m) => (
              <Choice
                key={m.id}
                name="payment"
                checked={paymentMethodId === m.id}
                onChange={() => setPaymentMethodId(m.id)}
              >
                {m.name}
              </Choice>
            ))}
          </div>
          {method && isCash(method.name) && (
            <Field
              label="Troco para quanto?"
              optional
              value={changeFor}
              onChange={(e) => setChangeFor(e.target.value)}
              inputMode="decimal"
              placeholder="Ex.: 100,00"
              maxLength={12}
            />
          )}
          <Field
            label="Observação do pedido"
            optional
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={300}
          />
        </Card>

        <input
          ref={honeypot}
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="absolute -left-[9999px]"
        />

        <Card>
          <dl className="tabular flex flex-col gap-1 text-ink">
            <div className="flex justify-between">
              <dt>Subtotal</dt>
              <dd>{formatBRL(priced.subtotal)}</dd>
            </div>
            {fulfillment === "DELIVERY" && (
              <div className="flex justify-between">
                <dt>Taxa de entrega</dt>
                <dd>{formatBRL(deliveryFee)}</dd>
              </div>
            )}
            <div className="flex justify-between text-lg font-semibold">
              <dt>Total</dt>
              <dd>{formatBRL(total)}</dd>
            </div>
          </dl>
        </Card>

        {belowMinimum && (
          <p className="text-sm font-medium text-wine">
            O pedido mínimo é {formatBRL(store.minOrderAmount)}.
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm font-medium text-wine">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={isPending || belowMinimum || priced.problems.length > 0}
          className="h-12 rounded-control bg-wine font-semibold text-bg hover:bg-wine-dark disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPending ? "Enviando..." : "Enviar pedido pelo WhatsApp"}
        </button>
        <p className="text-center text-xs text-muted">
          Usamos seus dados somente para preparar e entregar o pedido.
        </p>
      </form>
    </main>
  );
}
