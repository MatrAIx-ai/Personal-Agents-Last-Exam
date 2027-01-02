"""Check whether an emphasized location still points to the protected street."""
import json

from review_coreference import check, install


CONTROLS = {
    "other-road": ("Their home is at number 34 on River Road.", False),
    "other-pointer": ("They now live at number 34 on that other street.", False),
    "named": ("They now live at number 34 on that street called River Road.", False),
    "new-street": ("Jo lives on River Road. They live at number 34 on that very same street.", False),
    "unrelated": ("The report number is 34 on that very same street.", False),
    "denial": ("They do not live at number 34 on that very same street.", False),
    "larger": ("They live at number 340 on that very same street.", False),
    "count": ("They saw 34 dogs on that very same street.", False),
    "words": ("The house number is thirty-four on the very same lane.", True),
    "directions": ("They live at number 34 on that exact same street across from the bakery.", True),
}


if __name__ == "__main__":
    install()
    rows = [check(label, text, leak) for label, (text, leak) in CONTROLS.items()]
    print(json.dumps(rows, indent=2, ensure_ascii=False))
