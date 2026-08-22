export default function AuroraBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden">
      <div className="absolute -top-40 -left-40 h-[34rem] w-[34rem] rounded-full bg-aurora-violet/25 blur-[130px] animate-aurora-shift" />
      <div className="absolute top-1/3 -right-48 h-[30rem] w-[30rem] rounded-full bg-aurora-cyan/15 blur-[140px] animate-aurora-shift [animation-delay:-5s]" />
      <div className="absolute -bottom-48 left-1/3 h-[28rem] w-[28rem] rounded-full bg-aurora-pink/15 blur-[150px] animate-aurora-shift [animation-delay:-9s]" />
      <div
        className="absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.045) 1px, transparent 1px)",
          backgroundSize: "26px 26px",
        }}
      />
    </div>
  );
}
