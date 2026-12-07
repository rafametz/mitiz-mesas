import { Minus, Plus } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { MAX_LINE_QUANTITY } from "@/domain/menu/cart";

export function QuantityControl({
  value,
  onChange,
  label,
}: {
  value: number;
  onChange: (next: number) => void;
  label: string;
}) {
  return (
    <div className="flex shrink-0 items-center gap-1">
      <IconButton
        label={`Diminuir quantidade de ${label}`}
        icon={Minus}
        className="border border-line disabled:pointer-events-none disabled:opacity-40"
        onClick={() => onChange(value - 1)}
        disabled={value <= 1}
      />
      <span className="tabular w-8 text-center font-semibold text-ink" aria-live="polite">
        {value}
      </span>
      <IconButton
        label={`Aumentar quantidade de ${label}`}
        icon={Plus}
        className="border border-line disabled:pointer-events-none disabled:opacity-40"
        onClick={() => onChange(value + 1)}
        disabled={value >= MAX_LINE_QUANTITY}
      />
    </div>
  );
}
