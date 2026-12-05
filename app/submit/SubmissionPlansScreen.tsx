import PublicSiteHeader from "@/app/components/PublicSiteHeader";
import PlanPicker from "./PlanPicker";
import PlanPickerMain from "./PlanPickerMain";

export default function SubmissionPlansScreen({ initialPlan, cancelled = false }: { initialPlan?: string | null; cancelled?: boolean }) {
  return <div className="arena-app launch-page launch-pricing-page relative min-h-screen overflow-x-hidden text-zinc-950">
    <PublicSiteHeader actionHref="/products" actionLabel="Explore products" />
    <PlanPickerMain>
      <div className="launch-plan-intro" data-home-reveal="launch-heading" data-route-enter="up">
        <h1>Launch for Free. <span>Grow When <br className="hidden sm:block" />You&apos;re Ready.</span></h1>
      </div>
      <PlanPicker key={initialPlan ?? "choose"} cancelled={cancelled} />
    </PlanPickerMain>
  </div>;
}
