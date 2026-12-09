// How kanon-i-g3 is played (see src/player/players.js).

/* Kanon i G3 was made for four speakers round the pit. It plays on the timeline as a binaural mix of the
   four (its sound file and chapters set in genhoer-data's media window Lyd), with the gun emplacement in
   3D behind instead of a photo (QuadScene.js here, built in code in kanonstilling.js): the speakers stand
   where they stood, and waves go out from each as loud as its channel plays (levels.js). Playing it
   from outside opens the player, so you come into the 3D. speakers: clockwise from front left, angle =
   where a speaker stands, degrees clockwise from straight ahead */
export const player = {
    scene: true,
    opens: true,
    speakers: [
        { label: 'Forrest til venstre', angle: -45 },
        { label: 'Forrest til højre', angle: 45 },
        { label: 'Bagest til højre', angle: 135 },
        { label: 'Bagest til venstre', angle: -135 },
    ],
};
