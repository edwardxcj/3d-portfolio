export function buildHeroHand(parent, shell, pivot, joint) {
  // Rest outlines traced in the 1672 x 941 reference photograph's coordinates.
  // Every shell is a single closed absolute-coordinate contour; no background
  // polygon bridges the negative spaces between the independently posed digits.
  const palm = pivot(parent, 920, 347, 152);
  palm.name = "hero-palm";
  shell(
    palm,
    "M 746 401 L 746 391 L 773 375 L 778 375 L 779 368 L 822 343 L 831 342 L 857 326 L 861 320 L 870 315 L 883 320 L 932 342 L 963 376 L 969 422 L 963 439 L 941 449 L 914 437 L 901 416 L 883 427 L 856 428 L 848 409 L 823 400 L 812 429 L 790 434 L 772 411 L 762 414 Z",
    159,
    57,
    10,
  );
  shell(
    palm,
    "M 910 309 C 920 307 934 316 944 327 Q 954 338 953 350 L 945 371 L 956 391 Q 963 403 962 417 L 959 428 Q 955 435 947 438 L 935 430 L 925 409 Q 915 407 904 403 L 883 400 L 860 414 Q 853 416 845 409 L 827 400 L 808 395 Q 791 392 781 380 Q 781 373 790 365 L 813 353 L 833 343 L 852 328 L 875 318 L 894 315 Z",
    175,
    90,
    12,
  );

  // The palm is one curved volume. These shallow back-of-hand plates keep the
  // original texture legible while making the dorsal highlights catch light.
  shell(
    palm,
    "M 877 324 L 901 314 Q 909 313 918 321 L 923 328 L 908 348 L 883 370 Q 874 374 865 369 L 841 365 Q 837 362 843 356 L 861 341 Z",
    184,
    13,
    5,
  );
  shell(
    palm,
    "M 921 354 Q 929 352 935 360 L 946 383 L 950 402 L 943 413 Q 938 416 932 410 L 913 391 L 909 375 Z",
    185,
    15,
    5,
  );
  const definitions = [
    {
      name: "outer-finger",
      base: [766, 397, 181],
      middle: [730, 450, 181],
      tip: [719, 510, 183],
      radius: [12, 10.5, 9.5],
      curl: [-0.18, -0.375, -0.25],
      spread: -0.052,
      contours: [
        "M 739 406 L 747 402 L 754 394 Q 772 390 773 409 L 748 459 L 730 464 L 716 445 L 718 438 Z",
        "M 717 451 L 729 445 Q 747 445 747 463 L 739 502 L 732 513 L 714 514 L 705 502 L 711 459 Z",
        "M 707 518 Q 713 503 732 514 L 740 521 L 747 550 Q 746 562 738 563 L 724 558 Z",
      ],
    },
    {
      name: "middle-finger",
      base: [803, 404, 183],
      middle: [774, 468, 184],
      tip: [768, 536, 186],
      radius: [12.5, 11, 10],
      curl: [-0.17, -0.355, -0.22],
      spread: 0,
      contours: [
        "M 772 420 L 778 407 L 793 401 L 808 414 L 802 437 L 795 455 L 788 478 L 763 483 L 754 465 Z",
        "M 750 483 L 761 470 L 775 468 L 785 485 L 786 522 L 778 541 L 758 546 L 751 529 Z",
        "M 756 548 L 767 534 L 781 539 L 792 546 L 800 574 Q 799 586 789 592 L 775 584 Z",
      ],
    },
    {
      name: "inner-finger",
      base: [847, 403, 185],
      middle: [830, 437, 185],
      tip: [815, 490, 187],
      radius: [12.5, 11, 9],
      curl: [-0.2, -0.43, -0.255],
      spread: 0.055,
      contours: [
        "M 817 427 L 838 394 L 853 388 L 862 393 L 866 418 L 845 445 L 832 449 L 819 442 Z",
        "M 810 443 L 822 438 L 838 429 L 845 448 L 833 490 L 819 499 L 800 491 Z",
        "M 802 492 L 815 485 L 826 490 L 834 506 L 834 541 Q 830 559 812 550 L 807 542 Z",
      ],
    },
    {
      name: "thumb",
      base: [944, 426, 179],
      middle: [936, 470, 185],
      tip: [903, 510, 188],
      radius: [14, 12, 9.5],
      curl: [-0.235, -0.405, -0.295],
      spread: 0.082,
      contours: [
        "M 919 441 L 927 423 Q 941 412 955 430 L 960 442 L 954 487 L 919 474 Z",
        "M 903 487 L 918 471 L 938 461 L 955 485 L 945 499 L 928 514 L 912 513 L 903 500 Z",
        "M 889 506 L 902 490 L 917 492 L 925 513 L 901 534 L 891 533 Q 884 521 889 506 Z",
      ],
    },
  ];
  const digits = definitions.map((definition) => {
    const [bx, by, bz] = definition.base;
    const [mx, my, mz] = definition.middle;
    const [tx, ty, tz] = definition.tip;
    joint(palm, bx, by, bz - 12, definition.radius[0]);
    const base = pivot(palm, bx, by, bz);
    base.name = "hero-" + definition.name + "-base";
    shell(base, definition.contours[0], 195, 31, 5);
    joint(base, mx, my, mz - 10, definition.radius[1]);
    const middle = pivot(base, mx, my, mz);
    middle.name = "hero-" + definition.name + "-middle";
    shell(middle, definition.contours[1], 198, 29, 5);
    joint(middle, tx, ty, tz - 8, definition.radius[2]);
    const tip = pivot(middle, tx, ty, tz);
    tip.name = "hero-" + definition.name + "-tip";
    shell(tip, definition.contours[2], 200, 27, 5);
    return {
      definition,
      base,
      middle,
      tip,
    };
  });
  return function pose(flex = 0, spread = 0) {
    const input = Math.max(-1, Math.min(1, Number(flex) || 0));
    const opening = Math.max(-1, Math.min(1, Number(spread) || 0));
    // Stronger positive curl and restrained negative opening. At zero every
    // transform is exactly the original photograph's traced rest silhouette.
    const curl = input >= 0 ? input : input * 0.32;
    for (const digit of digits) {
      const def = digit.definition;
      digit.base.rotation.x = def.curl[0] * curl;
      digit.middle.rotation.x = def.curl[1] * curl;
      digit.tip.rotation.x = def.curl[2] * curl;
      digit.base.rotation.z = def.spread * opening;
      digit.middle.rotation.z = 0;
      digit.tip.rotation.z = 0;
      if (def.name === "thumb") {
        digit.base.rotation.z -= 0.055 * curl;
        digit.base.rotation.y = 0.085 * curl;
        digit.middle.rotation.z = -0.035 * curl;
      } else {
        digit.base.rotation.y = 0;
      }
    }
    palm.rotation.x = -0.012 * curl;
    palm.rotation.z = 0.006 * opening;
  };
}
