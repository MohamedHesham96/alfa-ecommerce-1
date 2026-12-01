import Skeleton from "./Skeleton";

// Mirrors the ad1 hero card in page.jsx: the card keeps its fixed height and
// the image area takes the space left below the text.
export default function AdHeroSkeleton() {
  return (
    <div className="xl:w-[580px] lg:w-[500px] xs:w-full h-[350px] rounded-2xl p-5 flex flex-col relative overflow-hidden bg-gradient-to-b from-[#2F4D4C] via-[#263F40] to-[#0F1B1B]">
      <div className="w-full shrink-0 text-center flex flex-col items-center gap-3">
        <Skeleton tone="dark" className="h-3.5 w-28" />
        <Skeleton tone="dark" className="h-6 w-3/4" />
        <Skeleton tone="dark" className="h-4 w-24" />
      </div>
      <Skeleton
        tone="dark"
        className="mt-4 w-[230px] min-h-0 flex-1 self-center rounded-2xl"
      />
    </div>
  );
}
