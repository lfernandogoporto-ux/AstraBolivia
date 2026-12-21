import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Andes, Trayectoria } from "@/components/landing/Cielo";
import { Contador } from "@/components/landing/Contador";
import { HoraBase } from "@/components/landing/HoraBase";
import { Parche } from "@/components/landing/Parche";
import { PlanoInteractivo } from "@/components/landing/PlanoInteractivo";
import { Astronauta, Nave } from "@/components/landing/Tripulantes";
import { FondoEspacio } from "@/components/app/FondoEspacio";
import inventario from "../../public/portada/inventario.webp";
import reservas from "../../public/portada/reservas.webp";
import cuarto from "../../public/portada/cuarto.webp";
import "./landing.css";

export const metadata: Metadata = {
  title: "ASTRA Inventario | Cada pieza de la misión, en su lugar",
};

const ORBITA = "M10 200 A190 58 0 1 0 390 200 A190 58 0 1 0 10 200";

// Una órbita inclinada alrededor de la insignia. La de atrás pasa detrás del logo, la de adelante por encima.
function Orbita({ frente = false }: { frente?: boolean }) {
  return (
    <svg className={frente ? "lp-orbita lp-orbita-frente" : "lp-orbita"} viewBox="0 0 400 400" aria-hidden="true">
      {frente && (
        <defs>
          <clipPath id="orbita-mitad">
            <rect x="0" y="200" width="400" height="200" />
          </clipPath>
        </defs>
      )}
      <g transform="rotate(-18 200 200)">
        <g clipPath={frente ? "url(#orbita-mitad)" : undefined}>
          <path d={ORBITA} className="lp-orbita-linea" />
          <circle r="4.5" className="lp-sat">
            <animateMotion dur="18s" repeatCount="indefinite" path={ORBITA} />
          </circle>
        </g>
      </g>
    </svg>
  );
}

const ROLES = [
  { id: "admin", nombre: "Admin", lema: "Control de misión", txt: "Invita a la gente, reparte los roles y pone los precios.", color: "#da291c", icono: "estrella" },
  { id: "directivo", nombre: "Directivo", lema: "Mando", txt: "Ve todo el inventario y autoriza lo que sale de ASTRA.", color: "#f4e400", icono: "brujula" },
  { id: "staff", nombre: "Staff", lema: "Cuida sus cuartos", txt: "Recibe lo que llega, hace el conteo y responde por sus cuartos.", color: "#007a3d", icono: "caja" },
  { id: "mentor", nombre: "Mentor", lema: "En el aula", txt: "Busca, saca y aparta material para sus cursos. No ve precios.", color: "#9ec5ff", icono: "cohete" },
  { id: "tablet", nombre: "Tablet", lema: "En la pared", txt: "Una por cuarto. PIN de 4 números y se cierra sola al minuto.", color: "#d7dbe3", icono: "tablet" },
] as const;

export default function Presentacion() {
  return (
    <div className="lp">
      <FondoEspacio fijo="oscuro" sinPlaneta />
      <div className="lp-progreso" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>

      <header className="lp-nav">
        <Link href="/" className="lp-marca" aria-label="ASTRA Inventario">
          <Image src="/logo-astra.webp" alt="" width={34} height={37} priority />
          <span>
            ASTRA <b>Inventario</b>
          </span>
        </Link>
        <nav aria-label="Secciones">
          <a href="#como">Cómo funciona</a>
          <a href="#dentro">Por dentro</a>
          <a href="#cuartos">Cuartos</a>
          <a href="#tripulacion">Tripulación</a>
        </nav>
        <Link href="/entrar" className="lp-btn lp-btn-chico">
          Entrar
        </Link>
      </header>

      <main>
        <section className="lp-hero" aria-labelledby="lp-titulo">
          <div className="lp-cielo" aria-hidden="true">
            <Trayectoria />
            <Nave id="nave-lejos" className="nave-lejos" />
            <Andes id="andes-1" />
          </div>

          <div className="lp-hero-in">
            <div className="lp-hero-txt">
              <p className="lp-base">
                <span className="lp-cinta" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                Base Cochabamba, Bolivia
              </p>
              <h1 id="lp-titulo">
                Cada pieza de la misión, <em>en su lugar.</em>
              </h1>
              <p className="lp-bajada">
                El inventario de ASTRA Bolivia: qué hay, dónde está y quién lo tiene, en cada cuarto, desde la tablet o el
                celular.
              </p>
              <div className="lp-ctas">
                <Link href="/entrar" className="lp-btn">
                  Entrar al sistema
                </Link>
                <a href="#como" className="lp-btn lp-btn-fantasma">
                  Ver cómo funciona
                </a>
              </div>
            </div>

            <div className="lp-insignia">
              <Orbita />
              <Image
                src="/logo-astra.webp"
                alt="Insignia de ASTRA Bolivia"
                width={614}
                height={662}
                priority
                sizes="(max-width: 900px) 60vw, 440px"
              />
              <Orbita frente />
              <Astronauta id="astro-1" className="astro-hero" />
            </div>
          </div>
          <Astronauta id="astro-2" className="astro-lejos" />

          <div className="lp-hud" aria-label="Datos de la base">
            <span className="cifras">17°23′ S 66°09′ O</span>
            <span className="lp-hud-alt">
              <span className="cifras">2558</span> m sobre el mar
            </span>
            <HoraBase />
          </div>
        </section>

        <section className="lp-tele" aria-labelledby="lp-tele-t">
          <div className="lp-tele-in">
            <h2 id="lp-tele-t">La base en números</h2>
            <dl>
              <div>
                <dt>cuartos en el plano, para verlos en 3D</dt>
                <dd>
                  <Contador valor={11} />
                </dd>
              </div>
              <div>
                <dt>áreas de ASTRA, de la Academia al Observatorio</dt>
                <dd>
                  <Contador valor={6} />
                </dd>
              </div>
              <div>
                <dt>roles, y cada quien ve lo suyo</dt>
                <dd>
                  <Contador valor={5} />
                </dd>
              </div>
              <div>
                <dt>solo buscador para encontrar todo</dt>
                <dd>
                  <Contador valor={1} />
                </dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="lp-como" id="como" aria-labelledby="lp-como-t">
          <div className="lp-cab">
            <h2 id="lp-como-t">Cuatro maniobras. Nada más.</h2>
            <p>
              Lo que antes era buscar en una planilla y preguntar por WhatsApp, ahora es una cuenta regresiva corta, desde
              la tablet del cuarto o desde tu celular.
            </p>
          </div>

          <div className="lp-pasos-marco">
            <svg className="lp-ruta" viewBox="0 0 100 168" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0.5 168 C 12 128, 20 106, 25.6 96 S 43 52, 51.2 40 S 70 7, 76.8 0" />
            </svg>
            <ol className="lp-pasos">

            <li className="lp-paso lp-revela">
              <span className="lp-t cifras">T-3</span>
              <h3>Búscalo como te salga</h3>
              <p>Si lo escribes mal, igual lo encuentra. «Tijeraz» te lleva a las tijeras y «desarmador» al destornillador.</p>
              <div className="lp-pantalla v-busca" aria-hidden="true">
                <div className="v-campo">
                  <svg viewBox="0 0 20 20" width="14" height="14">
                    <circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="2" />
                    <path d="M13 13 L17.5 17.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                  tijeraz<i className="v-cursor" />
                </div>
                <ul>
                  <li>
                    <span>
                      <b>Tijera</b> grande
                    </span>
                    <em>8</em>
                  </li>
                  <li>
                    <span>
                      <b>Tijera</b> pequeña
                    </span>
                    <em>12</em>
                  </li>
                </ul>
              </div>
            </li>

            <li className="lp-paso lp-revela">
              <span className="lp-t cifras">T-2</span>
              <h3>Ubícalo en el plano</h3>
              <p>Cada cosa tiene su lugar. Lo tocas y ves el cuarto en 3D, con su estante y su nivel.</p>
              <div className="lp-pantalla v-cuarto" aria-hidden="true">
                <Image src={cuarto} alt="" sizes="(max-width: 600px) 92vw, 300px" placeholder="blur" />
                <span className="v-chip cifras">D-R1 · nivel 3</span>
              </div>
            </li>

            <li className="lp-paso lp-revela">
              <span className="lp-t cifras">T-1</span>
              <h3>Sácalo con tu PIN</h3>
              <p>En la tablet del cuarto pones tus 4 números. Queda anotado quién lo lleva y cuándo vuelve.</p>
              <div className="lp-pantalla v-pin" aria-hidden="true">
                <p className="v-quien">
                  <b>Diego Rojas</b>
                  <span>2 multímetros</span>
                </p>
                <div className="v-puntos">
                  <i />
                  <i />
                  <i />
                  <i />
                </div>
                <p className="v-vuelve">Vuelven el viernes</p>
              </div>
            </li>

            <li className="lp-paso lp-revela">
              <span className="lp-t cifras">T-0</span>
              <h3>Devuélvelo y se avisa</h3>
              <p>Cuando vuelve, la cantidad se corrige sola. Y si algo se atrasa o se acaba, te avisa la campana.</p>
              <div className="lp-pantalla v-aviso" aria-hidden="true">
                <div className="v-toast v-toast-atras">Volvió la pistola de silicona</div>
                <div className="v-toast">
                  <span className="v-check">
                    <svg viewBox="0 0 20 20" width="12" height="12">
                      <path d="M4 10.5 L8.5 15 L16 6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                  <span>
                    <b>Volvió el multímetro</b>
                    Diego lo dejó en el Maker Space.
                  </span>
                </div>
              </div>
            </li>
            </ol>
          </div>
        </section>

        <section className="lp-dentro" id="dentro" aria-labelledby="lp-dentro-t">
          <div className="lp-cab">
            <h2 id="lp-dentro-t">Así se ve por dentro.</h2>
            <p>Como una tienda: cada cosa con su foto, cuánto queda y dónde está. Igual de fácil en la compu y en el celular.</p>
          </div>
          <div className="lp-equipos">
            <figure className="lp-compu">
              <Image src={inventario} alt="Pantalla del inventario en la compu, con tarjetas de cada material" sizes="(max-width: 900px) 92vw, 860px" placeholder="blur" />
            </figure>
            <figure className="lp-cel">
              <Image src={reservas} alt="Pantalla de reservas para cursos en el celular" sizes="(max-width: 900px) 40vw, 260px" placeholder="blur" />
            </figure>
            <Astronauta id="astro-3" className="astro-dentro" />
          </div>
          <ul className="lp-extras">
            <li><b>Etiquetas QR</b>Escaneas una caja y ves qué tiene adentro.</li>
            <li><b>Reservas</b>Apartas el material de tu curso para que no falte.</li>
            <li><b>Kits</b>Todo lo de un taller sale de un solo toque.</li>
            <li><b>Actas y reportes</b>En PDF, listos para firmar o mandar.</li>
          </ul>
        </section>

        <section className="lp-cuartos" id="cuartos" aria-labelledby="lp-cuartos-t">
          <div className="lp-cab">
            <h2 id="lp-cuartos-t">El edificio, cuarto por cuarto.</h2>
            <p>
              Es la maqueta de verdad: gírala con el dedo o el mouse, acércala y toca un cuarto para verlo por dentro.
            </p>
          </div>
          <PlanoInteractivo />
        </section>

        <section className="lp-trip" id="tripulacion" aria-labelledby="lp-trip-t">
          <div className="lp-cab">
            <h2 id="lp-trip-t">Cada quien con su insignia.</h2>
            <p>
              Nadie entra sin invitación. El Admin invita a tu correo personal y tú creas tu
              contraseña.
            </p>
          </div>
          <ul className="lp-parches">
            {ROLES.map((r) => (
              <li key={r.id} className="lp-parche lp-revela">
                <Parche id={r.id} nombre={r.nombre} color={r.color} icono={r.icono} />
                <h3>{r.nombre}</h3>
                <p className="lp-lema">{r.lema}</p>
                <p>{r.txt}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="lp-final" aria-labelledby="lp-final-t">
          <Nave id="nave-final" className="nave-final" />
          <div className="lp-luna" aria-hidden="true">
            <Astronauta id="astro-luna" className="astro-luna" bandera />
          </div>
          <Andes id="andes-2" />
          <div className="lp-final-in">
            <h2 id="lp-final-t">Listos para el despegue.</h2>
            <p>Entra con la cuenta a la que te invitó ASTRA. Si todavía no tienes una, pídesela al administrador.</p>
            <Link href="/entrar" className="lp-btn">
              Entrar al sistema
            </Link>
          </div>
        </section>
      </main>

      <footer className="lp-pie">
        <Image src="/logo-astra.webp" alt="" width={44} height={47} />
        <div>
          <p className="lp-pie-nombre">ASTRA Bolivia</p>
          <p lang="en">Academy &amp; Society, Technological, Research and Astro Science</p>
        </div>
        <p className="lp-pie-nota">Inventario interno del equipo. Hecho en Cochabamba.</p>
      </footer>
    </div>
  );
}
