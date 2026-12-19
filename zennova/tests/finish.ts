export default async function finish() {
  await fetch('http://127.0.0.1:4174/finish');
}
