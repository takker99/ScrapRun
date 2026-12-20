import { toPlantUML } from "./toPlantumlURL.ts";
import { assertEquals } from "../../deps/testing.ts";

const alphabet =
  "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_";

/** PlantUMLのencode64をデコードする */
const decode64 = (encoded: string): Uint8Array => {
  const bits = [...encoded]
    .map((char) => alphabet.indexOf(char).toString(2).padStart(6, "0"))
    .join("");
  const bytes = new Uint8Array(Math.floor(bits.length / 8));
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(bits.slice(i * 8, (i + 1) * 8), 2);
  }
  // encode64は3バイト単位なので end に0のパディングが入ることがある
  let end = bytes.length;
  while (end > 0 && bytes[end - 1] === 0) end--;
  return bytes.slice(0, end);
};

/** 生成したURLが元のUMLを復元できることを確かめる
 *
 * deflateのバイト列はDenoのバージョンで変わることがあるので、
 * 圧縮結果の文字列そのものではなく復元されたUMLを比較する。
 */
const assertRoundTrip = async (url: string, uml: string): Promise<void> => {
  const encoded = url.split("/").at(-1)?.replace(/^~1/, "");
  assertEquals(encoded !== undefined, true);
  const bytes = decode64(encoded!);
  const stream = new Blob([bytes.buffer as ArrayBuffer]).stream()
    .pipeThrough(new DecompressionStream("deflate"));
  assertEquals(await new Response(stream).text(), uml);
};

Deno.test("toPlantUML()", async (t) => {
  await t.step("png", async () => {
    const uml = `
    @startuml
    class Car
    @enduml
  `;
    const url = await toPlantUML(uml, "png");
    assertEquals(
      url.startsWith("https://www.plantuml.com/plantuml/png/~1"),
      true,
    );
    await assertRoundTrip(url, uml);
  });
  await t.step("ascii", async () => {
    const uml = `
    @startuml
    class Car
    @enduml
  `;
    const url = await toPlantUML(uml);
    assertEquals(
      url.startsWith("https://www.plantuml.com/plantuml/svg/~1"),
      true,
    );
    await assertRoundTrip(url, uml);
  });

  await t.step("unicode", async () => {
    const uml = `@startgantt
  hide footbox
  Project starts 2021-11-30
  [12月上旬] starts 2021-12-01 and ends 2021-12-10
  [12月中旬] starts 2021-12-11 and ends 2021-12-20
  [12月下旬] starts 2021-12-21 and ends 2021-12-31
  -- 行事 --
  [冬至] happens 2021-12-22
  [クリスマス] starts 2021-12-24 and ends 2021-12-25
  [仕事納め] happens 2021-12-28
  [大晦日] happens 2021-12-31
 @endgantt`;
    const url = await toPlantUML(uml);
    assertEquals(
      url.startsWith("https://www.plantuml.com/plantuml/svg/~1"),
      true,
    );
    await assertRoundTrip(url, uml);
  });
});
