"use client";
import { ActivityChart as AC, MasteryChart as MC } from "./charts-inner";

export function ActivityChart(props: {
  data: { day: string; minutes: number; cards: number }[];
}) {
  return <AC {...props} />;
}
export function MasteryChart(props: {
  data: { name: string; value: number }[];
}) {
  return <MC {...props} />;
}
