import NextLink from "next/link";

export default function NotFound() {
  return (
    <section className="section">
      <div className="section__inner">
        <p className="kicker">404</p>
        <h1>Sidan finns inte</h1>
        <p>
          Sidan kan ha flyttats eller tagits bort. <NextLink href="/">Till startsidan</NextLink>
        </p>
      </div>
    </section>
  );
}
