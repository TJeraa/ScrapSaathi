"use client";
import { Progress, Group, Text } from "@mantine/core";
import { IconScale } from "@tabler/icons-react";

export function WeightTicket({
  supplier,
  label,
  quantity,
}: {
  supplier: string;
  label: string;
  quantity: string;
}) {
  return (
    <div className="weight-ticket" aria-hidden="true">
      <div className="ticket-paper">
        <header>
          <IconScale size={20} stroke={1.6} />
          <span>{supplier}</span>
        </header>
        <span className="ticket-caption">{label}</span>
        <strong>{quantity}</strong>
        <div className="ticket-rule" />
      </div>
    </div>
  );
}
export function ReceiptGauge({
  received,
  agreed,
  label,
}: {
  received: number;
  agreed: number;
  label: string;
}) {
  const percent = agreed ? Math.round((received / agreed) * 1000) / 10 : 0;
  return (
    <div className="receipt-gauge">
      <Group justify="space-between" mb={6}>
        <Group gap={6}>
          <IconScale size={16} />
          <Text size="sm">{label}</Text>
        </Group>
        <Text size="sm" fw={700}>
          {percent}%
        </Text>
      </Group>
      <Progress
        aria-label={label}
        value={Math.min(100, percent)}
        size={6}
        color="var(--yard-action)"
        radius="xl"
      />
    </div>
  );
}
