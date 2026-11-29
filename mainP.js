import gsap from 'gsap';

const cards = document.querySelectorAll('.oPCard');
const timelines = new Map();



if (window.innerWidth <= 768) {

} else {
    // Desktop-specific animations
    cards.forEach(card => {
    const oPCBackground = card.querySelector('.oPCTitleText');
    const text = card.querySelector('.oPCTitle');
    const tl = gsap.timeline({ paused: true });
    tl.to(oPCBackground, { opacity: 1, duration: 0.3, ease: "power2.out" }, 0)
      .to(text, { opacity: 1, duration: 0.3, ease: "power2.out" }, 0);
    timelines.set(card, tl);
    card.addEventListener('mouseenter', () => {
        tl.play();
    });
    card.addEventListener('mouseleave', () => {
        tl.reverse();
    });
});
}