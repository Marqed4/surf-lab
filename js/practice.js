// Surf quiz.
(() => {
  const questions = [
    { q: "You are on the right side of a ramp. What do you hold?", a: ["W", "A", "D"], right: 1, why: "A points into the ramp from the right side." },
    { q: "Why is there no friction on a surf ramp?", a: ["It is made of ice", "It is too steep to count as ground", "The server turns friction off"], right: 1, why: "A surface steeper than about 45 degrees is not ground to the engine, so you are treated as being in the air." },
    { q: "You keep flying over the top of the ramp. What do you do?", a: ["Hold W", "Press the strafe key harder", "Let go of the strafe key for a moment"], right: 2, why: "Less pressure into the ramp lets gravity bring you back down the face." },
    { q: "You want to curve left in the air. What is right?", a: ["Hold A and move the mouse left", "Hold W and move the mouse left", "Hold D and move the mouse left"], right: 0, why: "In an air strafe the key and the mouse go the same way." },
    { q: "Which server setting made surfing take off?", a: ["sv_gravity", "airaccelerate", "mp_friendlyfire"], right: 1, why: "Raising airaccelerate from 10 to 100 gave players enough control in the air." },
  ];
  const quiz = document.getElementById("quiz");
  const score = document.getElementById("score");
  let right = 0;
  let answered = 0;
  questions.forEach((question, number) => {
    const card = document.createElement("div");
    card.className = "card p-3 mb-3";
    const title = document.createElement("h3");
    title.className = "h6";
    title.textContent = `${number + 1}. ${question.q}`;
    const feedback = document.createElement("p");
    feedback.className = "mb-0 mt-2";
    feedback.setAttribute("role", "status");
    const buttons = question.a.map((answer, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn btn-outline-light btn-sm me-2 mb-2";
      button.textContent = answer;
      button.addEventListener("click", () => {
        const correct = index === question.right;
        buttons.forEach((other) => (other.disabled = true));
        buttons[question.right].classList.replace("btn-outline-light", "btn-success");
        if (!correct) button.classList.replace("btn-outline-light", "btn-danger");
        feedback.textContent = `${correct ? "Correct." : "Not quite."} ${question.why}`;
        right += correct ? 1 : 0;
        answered += 1;
        score.textContent = `Score: ${right} of ${answered} answered (${questions.length} questions)`;
      });
      return button;
    });
    card.append(title, ...buttons, feedback);
    quiz.appendChild(card);
  });
})();
