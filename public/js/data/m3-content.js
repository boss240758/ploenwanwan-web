/**
 * หัวข้อชวนคุยสำหรับมุม "ภูมิปัญญา" (Voice Legacy — บันทึกเสียงเล่าเรื่องให้ลูกหลานฟัง)
 * - ข้อความธรรมดาล้วน ล็อกด้วย deepFreeze ไม่มีแท็ก HTML และไม่มี URL ภายนอก
 */

function deepFreeze(obj) {
  if (obj && typeof obj === 'object' && !Object.isFrozen(obj)) {
    Object.freeze(obj);
    for (const key of Object.keys(obj)) {
      deepFreeze(obj[key]);
    }
  }
  return obj;
}

export const WISDOM_TOPICS = deepFreeze([
  {
    id: 'topic-recipe',
    label: 'เคล็ดลับอาหารหรือขนมไทย',
    prompt: 'เมนูเด็ดหรือขนมไทยที่ท่านทำอร่อยที่สุด มีเคล็ดลับเล็กๆ อะไรที่อยากฝากให้ลูกหลานลองทำตามครับ?',
    imageSrc: '/assets/images/wisdom-weaving.png',
    imageAlt: 'ภาพกี่ทอผ้าไม้แบบไทยโบราณ สื่อถึงความประณีตและภูมิปัญญาในครัวเรือน'
  },
  {
    id: 'topic-childhood',
    label: 'ความทรงจำวัยเด็ก',
    prompt: 'การละเล่นไทย งานวัด หรือบรรยากาศแถวบ้านสมัยท่านยังเด็ก มีเรื่องไหนที่นึกถึงทีไรก็ยิ้มได้บ้างครับ?',
    imageSrc: '/assets/images/wisdom-water.png',
    imageAlt: 'ภาพลายคลื่นน้ำสีครามและทอง สื่อถึงวิถีชีวิตริมน้ำและความทรงจำในวันวาน'
  },
  {
    id: 'topic-proverb',
    label: 'ข้อคิดดีๆ ฝากลูกหลาน',
    prompt: 'หลักการใช้ชีวิตหรือคำสอนของคุณพ่อคุณแม่ที่ท่านยึดถือมาตลอด อยากฝากคำไหนไว้เป็นกำลังใจให้ลูกหลานครับ?',
    imageSrc: '/assets/images/wisdom-lotus.png',
    imageAlt: 'ภาพวาดดอกบัวไทยบานสงบเหนือผิวน้ำ สื่อถึงข้อคิดและปัญญาอันสงบเย็น'
  },
  {
    id: 'topic-song',
    label: 'เพลงไทยหรือมหรสพที่ชอบ',
    prompt: 'เพลงไทยเดิม ลิเก ลำตัด หรือเรื่องเล่าที่ท่านชื่นชอบในวันวาน มีความหลังพิเศษอย่างไรบ้างครับ?',
    imageSrc: '/assets/images/art-rodnam.png',
    imageAlt: 'ภาพลายรดน้ำช่อดอกบัวสีทองบนพื้นดำ สื่อถึงสุนทรียะและมหรสพไทยโบราณ'
  },
  {
    id: 'topic-free',
    label: 'เล่าเรื่องตามใจฉัน',
    prompt: 'วันนี้ท่านอยากฝากคำอวยพรหรือเล่าเรื่องราวประทับใจเรื่องใดให้คนในครอบครัวฟัง พูดคุยสบายๆ ได้เลยครับ',
    imageSrc: '/assets/images/hero-temple.png',
    imageAlt: 'ภาพวิหารไม้สถาปัตยกรรมล้านนา สื่อถึงบรรยากาศชานเรือนอันอบอุ่น'
  }
]);